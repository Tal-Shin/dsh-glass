/**
 * engine.js — the pond's lifecycle, ported from the original site's `koi-pond.tsx`.
 *
 * The React component on the site does four things this module also does, in
 * plain DOM: own the rAF loop with a fixed-step accumulator, keep the canvas
 * sized to its box, measure the content the koi must swim around, and translate
 * pointer/click input into curiosity, food and fright. What it adds is what a
 * shell needs and a landing page does not: it survives being mounted into a live
 * application, it pauses when the window is hidden or the canvas is covered, and
 * it tears every listener down on dispose.
 *
 * One thing it deliberately does *not* do is steer the koi around the shell's
 * panels. On the site the prose block is the only thing over the water, so the
 * fish avoid it and fade beneath it. In a shell every panel is a frosted sheet:
 * the whole point of the theme is that a koi swims *under* the sidebar and the
 * composer and reads through the blur. Steering them away would leave every
 * glass panel empty, which is exactly the failure this module used to have.
 */

import { clamp, World } from './world.js';
import { KoiRenderer } from './renderer.js';

// The step for a still frame and the longest single step (World#advance).
const STEP = 1 / 60;
// Content over the pond carries this attribute; koi steer around it and fade beneath it.
const AVOID_TARGETS = '[data-cngtn-avoid]';
// Koi swim out from under this for as long as it is marked, and nothing fades.
const STEER_TARGETS = '[data-koi-steer]';
// Re-measure the content boxes this often to follow layout shifts. In time, not
// frames, so a 240 Hz display does not pay four times what a 60 Hz one does.
export const MEASURE_MS = 250;
// The pond paints at the rate World#paintRate asks for (60-120 a second), on the display
// frame nearest that interval, and steps the world once per paint. It is decoration: it
// never takes a 240 Hz display's every frame, because every paint makes the glass above
// re-blur. While the page scrolls it yields further, so scrolling keeps the whole frame.
const SCROLL_PAINT_MS = 1000 / 24;
export const SCROLL_SETTLE_MS = 200;
/**
 * Paint on this display frame, or wait one more? Whichever lands nearer the interval, but
 * never sooner than 120 paints a second allow, which a 144 or 165 Hz display would otherwise
 * round up to its every frame.
 */
const paintDue = (elapsed, frameGap, interval) => elapsed + frameGap / 2 >= interval && elapsed > 1000 / 120 - 1;
// Content boxes closer than this merge, so koi aren't squeezed into the slot between them.
const MERGE_GAP_PX = 72;
// The composer's card counts as a control: a click on its glass is meant to focus the editor,
// not to drop food through it.
const INTERACTIVE =
  "a, button, input, textarea, select, label, [role='button'], [role='menuitem'], [contenteditable='true'], [data-composer-card], [data-cngtn-ignore]";

/**
 * Surfaces that genuinely hide the water. Only the status strip is opaque in
 * this theme; the sidebar, the right panel and the composer are frosted glass,
 * so a koi under one is *meant* to be seen. Steering away from them would make
 * the glass pointless.
 *
 * Every entry is a `data-*` hook the shell publishes itself — never a hashed
 * CSS-module class — so a DSH update cannot silently turn this list into a
 * no-op.
 */
const OPAQUE_SELECTORS = ['[data-shell-bottom]'];

/**
 * The elements with an ancestor `levels` up from a match, each once: the set
 * `:has(> * > X)` (levels 2) or `:has(> X)` (levels 1) selects, reached from X.
 * The lists below run four times a second, and a querySelectorAll with a bare
 * `:has()` tests every element in the page and leaves the browser's :has
 * bookkeeping on all of them; after that, each DOM change the shell made while
 * a conversation scrolled rechecked the whole ancestor chain (2026-11-28,
 * DSH 0.2.2-rc.5: restyles of about 3,000 elements at every measurement).
 */
const above = (selector, levels) => () => {
  const found = new Set();
  for (let el of document.querySelectorAll(selector)) {
    for (let i = 0; i < levels && el; i++) el = el.parentElement;
    if (el) found.add(el);
  }
  return [...found];
};
/** Every `header` that contains a match: what `header:has(X)` selects. */
const headersAround = (selector) => () => {
  const found = new Set();
  for (const el of document.querySelectorAll(selector)) {
    for (let up = el.parentElement; up; up = up.parentElement) if (up.localName === 'header') found.add(up);
  }
  return [...found];
};

/**
 * Bare text on the open water of the start page: the fish fade hard beneath it
 * and stay at full strength everywhere else.
 */
const TEXT_SELECTORS = [
  above('[data-slot="conversation.hero.brand.mark"]', 2),
  above('[data-slot="conversation.hero.workspace"]', 1),
];
/** Glass panels: the blur alone cannot hold small grey text over a dark koi. */
const PANEL_SELECTORS = ['[data-slot="sidebar"]', '[data-sidebar-right-open]'];
/** How much of a fish survives under bare text. */
const TEXT_FLOOR = 0.14;
/** Text on the conversation card: the glass carries legibility, so the fade is gentle. */
const CARD_SELECTORS = ['[data-chat-turn]', headersAround('[data-conversation-tabs]'), '[data-composer-card] + *'];
const CARD_FLOOR = 0.55;

function mergeNearby(boxes) {
  const merged = [];
  for (const b of [...boxes].sort((p, q) => p.top - q.top)) {
    const near = merged.find(
      (m) => b.top - m.bottom < MERGE_GAP_PX && b.left - m.right < MERGE_GAP_PX && m.left - b.right < MERGE_GAP_PX
    );
    if (!near) {
      merged.push({ ...b });
      continue;
    }
    near.left = Math.min(near.left, b.left);
    near.right = Math.max(near.right, b.right);
    near.bottom = Math.max(near.bottom, b.bottom);
  }
  return merged;
}

/**
 * The DOM side of a pond: what it watches, and how it reads the page. A subclass supplies
 * the drawing side, here or off the main thread, through schedule, resize, feed,
 * pointerMoved, pointerLeft and scrolled.
 */
export class PondSurface {
  constructor(canvas) {
    this.canvas = canvas;
    this.box = null;
    this.visible = true;
    this.disposed = false;
    this.hidden = document.hidden;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    // A forced-colors palette has no place for a pond either: it would only sit behind the text.
    this.reducedTransparency = window.matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)');
  }

  /** Subclass fields do not exist during super(), so each subclass calls this last. */
  attach() {
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.intersectionObserver = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.schedule();
    });
    this.resizeObserver.observe(this.canvas);
    this.intersectionObserver.observe(this.canvas);
    this.reducedMotion.addEventListener('change', this.onPreferenceChange);
    this.reducedTransparency.addEventListener('change', this.onPreferenceChange);
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('click', this.onClick);
    window.addEventListener('dsh-glass:splash', this.onSplash);
    window.addEventListener('dsh-glass:writing', this.onWriting);
    document.addEventListener('scroll', this.onAnyScroll, { capture: true, passive: true });
    document.documentElement.addEventListener('pointerleave', this.onPointerLeave);
    window.addEventListener('blur', this.onPointerLeave);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.resize();
    this.schedule();
  }

  destroy() {
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.intersectionObserver.disconnect();
    this.reducedMotion.removeEventListener('change', this.onPreferenceChange);
    this.reducedTransparency.removeEventListener('change', this.onPreferenceChange);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('click', this.onClick);
    window.removeEventListener('dsh-glass:splash', this.onSplash);
    window.removeEventListener('dsh-glass:writing', this.onWriting);
    document.removeEventListener('scroll', this.onAnyScroll, { capture: true });
    document.documentElement.removeEventListener('pointerleave', this.onPointerLeave);
    window.removeEventListener('blur', this.onPointerLeave);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  /** True when the shell is painting its light palette. */
  readIsLight() {
    return !document.body.hasAttribute('data-ds-dark-theme');
  }

  /**
   * The canvas is fixed to the window, so its box changes only on a resize. Keeping it means
   * a pointer event never has to read layout.
   */
  measureCanvas() {
    this.box = this.canvas.getBoundingClientRect();
    return this.box;
  }

  /** Canvas-space rects for one list of selectors or finders, skipping anything unrendered. */
  rectsFor(selectors) {
    const origin = this.canvas.getBoundingClientRect();
    const nodes = selectors.flatMap((selector) => (typeof selector === 'function' ? selector() : Array.from(document.querySelectorAll(selector))));
    return nodes
      .map((el) => el.getBoundingClientRect())
      .filter((b) => b.width > 0 && b.height > 0)
      .map((b) => ({
        left: b.left - origin.left,
        top: b.top - origin.top,
        right: b.right - origin.left,
        bottom: b.bottom - origin.top,
      }));
  }

  contentBoxes() {
    // `data-koi-avoid` is the site's own contract: steer around it *and* fade
    // beneath it. The shell's opaque panels only steer; the text blocks only
    // fade. Keeping the two lists apart matters, because merging an opaque
    // full-height sidebar with the composer would otherwise produce one huge box
    // that washes out half the pond.
    const own = mergeNearby(this.rectsFor([AVOID_TARGETS]));
    const opaque = mergeNearby(this.rectsFor(OPAQUE_SELECTORS));
    const text = mergeNearby(this.rectsFor(TEXT_SELECTORS));
    const card = mergeNearby(this.rectsFor(CARD_SELECTORS));
    // Not merged: a merged box would span the gutters between the panels, which is
    // the one place the fish should stay crisp.
    const panels = this.rectsFor(PANEL_SELECTORS);
    return {
      // Steering is limited to the panels that genuinely hide water. The faded
      // boxes only dim what is drawn beneath them; adding them to `avoid` would
      // let the composer's full-width seat merge with the sidebar into one wall
      // and push every fish out of the centre column.
      avoid: [...own, ...opaque, ...this.rectsFor([STEER_TARGETS])],
      groups: [
        // The site's own contract: faint, so a koi reads as being under the words.
        { boxes: own, floor: 0.15 },
        // Words win over water; the feathered edge keeps the fade from reading as a box.
        { boxes: text, floor: TEXT_FLOOR },
        { boxes: card, floor: CARD_FLOOR },
        { boxes: panels, floor: CARD_FLOOR },
      ],
    };
  }

  toLocal(e) {
    const rect = this.box ?? this.measureCanvas();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    return { x, y, inside: x >= 0 && y >= 0 && x <= rect.width && y <= rect.height };
  }

  onPreferenceChange = () => {
    this.schedule();
  };

  onVisibilityChange = () => {
    this.hidden = document.hidden;
    this.schedule();
  };

  onAnyScroll = () => {
    this.scrolled();
  };

  onPointerMove = (e) => {
    this.pointerMoved(this.toLocal(e), e);
  };

  // glass-theme sends this when the composer leaves the start page; alone, this bundle never hears it.
  onSplash = (e) => {
    const box = this.boxFrom(e);
    if (box) this.splash(box);
  };

  onWriting = (e) => {
    const box = this.boxFrom(e);
    if (box) this.writing(box);
  };

  boxFrom(e) {
    if (this.reducedMotion.matches || this.reducedTransparency.matches) return null;
    const { left, top, width, height } = e.detail ?? {};
    if (!(width > 0 && height > 0)) return null;
    const { x, y } = this.toLocal({ clientX: left, clientY: top });
    return { x, y, width, height };
  }

  onPointerLeave = () => {
    this.pointerLeft();
  };

  // Clicks on empty space drop food; links, buttons, and text selection are left
  // alone.
  onClick = (e) => {
    if (this.reducedMotion.matches || this.reducedTransparency.matches) return;
    // The path recorded at dispatch, not target.closest(): a control that
    // re-renders as it is clicked can leave the target detached, with no
    // ancestors left to find the button through.
    if (e.composedPath().some((n) => n instanceof Element && n.matches(INTERACTIVE))) return;
    if (window.getSelection()?.toString()) return;
    const { x, y, inside } = this.toLocal(e);
    if (inside) this.feed(x, y);
  };
}

export class PondEngine extends PondSurface {
  constructor(canvas, options = {}) {
    super(canvas);
    this.world = new World({
      budget: options.budget ?? 0.7,
      fish: options.fish,
      young: options.young,
      palette: options.palette,
    });
    this.renderer = new KoiRenderer(canvas, { maxCells: options.maxCells ?? 26000 });
    this.raf = 0;
    this.last = 0;
    this.lastFrame = 0;
    this.frames = 0;
    this.lastPointerTime = 0;
    this.isLight = undefined;
    this.onStats = options.onStats ?? null;
    this.reported = { koi: -1, pellets: -1 };
    this.setTheme(this.readIsLight());
    this.attach();
  }

  /**
   * Change the school without remounting: population, palette, young koi.
   * The world re-seeds, which is what makes "how many fish" mean what it says.
   */
  setOptions(next = {}) {
    const applied = this.world.setOptions(next);
    // A re-seed gives the fish new identities, so the cached markings and ramps
    // are dead weight; clearing keeps a long session's memory flat.
    if (this.renderer.markingCache) this.renderer.markingCache.clear();
    this.measureContent();
    return applied;
  }

  /** Current pond settings, for a settings control to render. */
  getOptions() {
    return this.world.getOptions();
  }

  destroy() {
    super.destroy();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  setTheme(isLight) {
    if (this.isLight === isLight) return;
    this.isLight = isLight;
    this.renderer.setTheme(isLight);
    if (this.reducedMotion.matches) this.drawStill();
  }

  resize() {
    try {
      this.resizeNow();
    } catch (error) {
      console.error('[koi-pond] resize failed:', error && (error.stack || error.message));
    }
  }

  resizeNow() {
    const rect = this.measureCanvas();
    if (rect.width < 1 || rect.height < 1) return;
    this.renderer.resize(rect.width, rect.height, Math.min(window.devicePixelRatio || 1, 2));
    this.world.resize(rect.width, rect.height);
    this.measureContent();
    this.report();
    if (this.reducedMotion.matches) this.drawStill();
  }

  // Only call back when a count changes, so the host doesn't re-render every frame.
  report() {
    if (!this.onStats) return;
    const koi = this.world.koi.length;
    const pellets = this.world.pellets.length;
    if (koi === this.reported.koi && pellets === this.reported.pellets) return;
    this.reported = { koi, pellets };
    this.onStats(this.reported);
  }

  schedule = () => {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.disposed || !this.visible || this.hidden) return;
    // A user who asked the OS for less transparency gets the paper, not a pond.
    if (this.reducedTransparency.matches) {
      this.renderer.clear();
      return;
    }
    if (this.reducedMotion.matches) {
      this.drawStill();
      return;
    }
    this.last = this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  };

  measureContent() {
    const { avoid, groups } = this.contentBoxes();
    this.world.avoid = avoid;
    this.renderer.setDimBoxes(groups);
  }

  frame = (now) => {
    if (this.disposed) return;
    // A frame that throws must not end the pond.
    //
    // This used to be an unguarded body: one bad value anywhere in the
    // rasteriser threw before `requestAnimationFrame` was re-armed, the loop
    // stopped for good, and the only cure was toggling the plugin off and on.
    // The pond now survives a bad frame, reports it once, and keeps drawing —
    // the next frame usually succeeds, and a persistent fault is visible in the
    // console instead of looking like "the theme disappeared".
    try {
      if (now - (this.lastMeasure ?? 0) >= MEASURE_MS) {
        this.lastMeasure = now;
        this.measureContent();
      }
      const gap = now - this.lastFrame;
      this.lastFrame = now;
      const interval = now < (this.scrollingUntil ?? 0) ? SCROLL_PAINT_MS : 1000 / this.world.paintRate();
      const elapsed = now - this.last;
      if (paintDue(elapsed, gap, interval)) {
        const dt = Math.min(0.1, Math.max(0, elapsed / 1000));
        this.last = now;
        this.world.advance(dt);
        this.renderer.render(this.world, dt);
        this.report();
      }
      this.frameFaults = 0;
    } catch (error) {
      this.frameFaults = (this.frameFaults ?? 0) + 1;
      // Report the first fault with a stack, then stay quiet: a per-frame
      // console.error would flood the log at 60 Hz.
      if (this.frameFaults === 1) {
        console.error('[koi-pond] frame failed:', error && (error.stack || error.message));
      }
      if (this.frameFaults > 240) {
        // Four seconds of continuous failure: stop rather than spin.
        console.error('[koi-pond] pond stopped after repeated frame failures');
        return;
      }
    }
    this.raf = requestAnimationFrame(this.frame);
  };

  // Reduced motion: let the koi spread out, then hold a single frame.
  drawStill() {
    if (this.world.time < 4) {
      for (let i = 0; i < 240; i++) this.world.step(STEP);
    }
    try {
      this.measureContent();
      this.renderer.render(this.world, STEP);
      this.report();
    } catch (error) {
      console.error('[koi-pond] still frame failed:', error && (error.stack || error.message));
    }
  }

  scrolled() {
    this.scrollingUntil = performance.now() + SCROLL_SETTLE_MS;
  }

  pointerMoved({ x, y, inside }, e) {
    const p = this.world.pointer;
    const elapsed = Math.max(1, e.timeStamp - this.lastPointerTime) / 1000;
    const speed = Math.hypot(x - p.x, y - p.y) / elapsed;
    p.speed += (Math.min(speed, 5000) - p.speed) * 0.5;
    this.lastPointerTime = e.timeStamp;
    p.x = x;
    p.y = y;
    p.active = inside && e.pointerType !== 'touch';
  }

  pointerLeft() {
    this.world.pointer.active = false;
    this.world.pointer.speed = 0;
  }

  feed(x, y) {
    this.world.feed(x, y);
    this.report();
  }

  splash(box) {
    this.world.splash(box);
  }

  writing(box) {
    this.world.writing(box);
  }

  /** Exposed for the smoke test: step the simulation without a browser clock. */
  static step(world, seconds) {
    const steps = Math.round(seconds / STEP);
    for (let i = 0; i < steps; i++) world.step(STEP);
    return clamp(steps, 0, Infinity);
  }
}
