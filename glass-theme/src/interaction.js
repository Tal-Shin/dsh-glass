/**
 * Interaction parts mounted by apply(): the composer highlight, the workspace menu toggle,
 * surfaces growing from where they were opened, the droplet tab thumb, the composer's depth
 * over the conversation, and the pond's response to writing.
 */
import { MOTION } from './settings.js';
import { appleSpring, dropletFrames } from './motion.js';

/** The composer's highlight follows the pointer. */
export function mountHighlight() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reducedTransparency = window.matchMedia('(prefers-reduced-transparency: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  let frame = 0;
  let current = null;
  let painted = null;
  let x = 0;
  let y = 0;
  const clean = (element) => {
    element?.style.removeProperty('--lg-x');
    element?.style.removeProperty('--lg-y');
    element?.style.removeProperty('transform');
  };
  const reset = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    clean(painted);
    painted = null;
    current = null;
  };
  const paintHighlight = () => {
    frame = 0;
    if (!current?.isConnected) return reset();
    // With the lens on, the glint is its own composited element in the sheen, moved by a
    // transform: nothing is restyled or repainted but it. Without the lens the card's own
    // ::before paints it from --lg-x and --lg-y on the card.
    const glint = current.querySelector(':scope[data-lg-lens] > [data-lg-sheen] > s');
    const target = glint ?? current;
    if (painted && painted !== target) clean(painted);
    painted = target;
    // One layout read per frame, followed by the style writes.
    const rect = current.getBoundingClientRect();
    if (glint) {
      glint.style.transform = `translate(${(x - rect.left - rect.width / 2).toFixed(1)}px, ${(y - rect.top).toFixed(1)}px)`;
      return;
    }
    target.style.setProperty('--lg-x', `${Math.round(x - rect.left)}px`);
    target.style.setProperty('--lg-y', `${Math.round(y - rect.top)}px`);
  };
  const onMove = (event) => {
    if (reducedMotion.matches || reducedTransparency.matches || !finePointer.matches || event.pointerType !== 'mouse') return;
    const target = event.target instanceof Element ? event.target.closest('[data-composer-card]') : null;
    if (!target) return reset();
    if (target !== current) { reset(); current = target; }
    x = event.clientX;
    y = event.clientY;
    if (!frame) frame = requestAnimationFrame(paintHighlight);
  };
  const onOut = (event) => {
    if (current && (!(event.relatedTarget instanceof Node) || !current.contains(event.relatedTarget))) reset();
  };
  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerout', onOut, { passive: true });
  window.addEventListener('blur', reset);
  reducedMotion.addEventListener('change', reset);
  reducedTransparency.addEventListener('change', reset);
  finePointer.addEventListener('change', reset);
  return () => {
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerout', onOut);
    window.removeEventListener('blur', reset);
    reducedMotion.removeEventListener('change', reset);
    reducedTransparency.removeEventListener('change', reset);
    finePointer.removeEventListener('change', reset);
    reset();
  };
}

/**
 * DSH 0.2.2-rc.1 positions the workspace picker with getAnchorRect, but passes
 * no anchor element to Menu. Its document pointerdown handler therefore closes
 * the picker on its own button; the button's later click toggles it open again.
 * Keep that one press inside the trigger, leaving its click and keyboard toggle
 * to DSH. Attach on the trigger during capture so other document capture listeners
 * (including animation origins) still run normally. No observers or polling.
 */
export function mountWorkspaceToggle() {
  const TRIGGER = "[class*='_heroWorkspaceRow'] > button[aria-haspopup='menu']";
  let pending = null;
  const keepInside = (event) => { pending = null; event.stopPropagation(); };
  const onDown = (event) => {
    pending?.removeEventListener('pointerdown', keepInside);
    pending = null;
    if (event.button !== 0 || !(event.target instanceof Element)) return;
    const trigger = event.target.closest(TRIGGER);
    if (trigger?.getAttribute('aria-expanded') !== 'true') return;
    pending = trigger;
    trigger.addEventListener('pointerdown', keepInside, { once: true });
  };
  document.addEventListener('pointerdown', onDown, { capture: true, passive: true });
  return () => {
    document.removeEventListener('pointerdown', onDown, { capture: true });
    pending?.removeEventListener('pointerdown', keepInside);
    pending = null;
  };
}

/** Surfaces grow slightly once; DSH owns their dismiss/replace lifecycle. Never resurrect
    removed React nodes: a native fade has already finished by the time they unmount. */
export function mountOrigin() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const SURFACES = "[data-menu-material], [role='dialog']";
  const surfaces = new Map();
  const pending = new Set();
  let frame = 0;
  let press = null;
  const still = () => reducedMotion.matches || document.documentElement.dataset.lgMotion === 'off';
  const onDown = (event) => {
    if (event.button !== 0) return;
    const trigger = event.target instanceof Element ? event.target.closest('button, [role="button"], [role="combobox"]') : null;
    press = { at: performance.now(), box: trigger?.getBoundingClientRect() ?? null };
  };
  const onKey = () => { press = null; };
  const restore = (surface, entry) => {
    entry.animation?.cancel();
    surface.style.transformOrigin = entry.origin;
    surface.removeAttribute('data-lg-origin');
    pending.delete(surface);
    surfaces.delete(surface);
  };
  const place = (surface, entry) => {
    if (entry.placed || !surface.isConnected) return;
    if (/^(dismiss|replace)$/.test(surface.getAttribute('data-menu-phase') ?? '')) {
      pending.delete(surface);
      return;
    }
    const box = surface.getBoundingClientRect();
    // Hidden/zero-sized portals are retried; being observed is not being placed.
    if (!surface.offsetWidth || !surface.offsetHeight || !box.width || !box.height) return;
    entry.placed = true;
    pending.delete(surface);
    const from = entry.press?.box;
    const fresh = entry.press && performance.now() - entry.press.at < 600;
    const gap = from ? Math.hypot(Math.max(box.left - from.right, from.left - box.right, 0), Math.max(box.top - from.bottom, from.top - box.bottom, 0)) : Infinity;
    surface.style.transformOrigin = fresh && gap <= 24
      ? `${Math.round(Math.max(0, Math.min(box.width, from.left + from.width / 2 - box.left)))}px ${Math.round(Math.max(0, Math.min(box.height, from.top + from.height / 2 - box.top)))}px`
      : '50% 50%';
    if (still() || typeof surface.animate !== 'function') return;
    const { easing, ms } = appleSpring();
    const amount = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lg-motion')) || 1;
    // A small uniform scale keeps text readable even when the trigger is tiny.
    // Native menu phases fade their own content; no second opacity track or hidden hold.
    entry.animation = surface.animate([{ scale: String(1 - .015 * amount) }, { scale: '1' }], { duration: Math.min(ms, 200), easing });
    entry.animation.finished.catch(() => {});
  };
  const retry = () => {
    frame = 0;
    for (const surface of pending) {
      const entry = surfaces.get(surface);
      if (!surface.isConnected) { restore(surface, entry); continue; }
      place(surface, entry);
      if (performance.now() >= entry.until) pending.delete(surface);
    }
    if (pending.size) frame = requestAnimationFrame(retry);
  };
  const add = (surface) => {
    let entry = surfaces.get(surface);
    if (!entry) {
      entry = { origin: surface.style.transformOrigin, animation: null, placed: false, press, until: performance.now() + 300 };
      surfaces.set(surface, entry);
      // Suppress the CSS fallback before the first paint, not at animationstart a frame later.
      surface.setAttribute('data-lg-origin', '');
    }
    place(surface, entry);
    if (!entry.placed && !/^(dismiss|replace)$/.test(surface.getAttribute('data-menu-phase') ?? '')) pending.add(surface);
    if (pending.size && !frame) frame = requestAnimationFrame(retry);
  };
  const visit = (node, fn) => {
    if (!(node instanceof HTMLElement)) return;
    if (node.matches(SURFACES)) fn(node);
    for (const surface of node.querySelectorAll(SURFACES)) fn(surface);
  };
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') { add(record.target); continue; }
      for (const node of record.addedNodes) visit(node, add);
    }
    // A remove+add in one batch is a DOM move, not a dismiss.
    for (const [surface, entry] of surfaces) if (!surface.isConnected) restore(surface, entry);
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-menu-phase'] });
  document.addEventListener('pointerdown', onDown, { capture: true, passive: true });
  document.addEventListener('keydown', onKey, true);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    document.removeEventListener('pointerdown', onDown, { capture: true });
    document.removeEventListener('keydown', onKey, true);
    for (const [surface, entry] of surfaces) restore(surface, entry);
  };
}

/**
 * The view tabs' thumb is a drop of glass, not a sliding block. Anchor positioning puts it on
 * the new tab at once; this plays the journey on its ::before as a transform sampled from
 * dropletFrames, so it runs on the compositor at the display's rate while the shell renders
 * the new view (a left/width transition ran on the main thread, behind that work). A change
 * mid-way starts from where the thumb is drawn, not from where it was going.
 */
export function mountDroplet() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const TABS = '[data-conversation-tabs]';
  const off = () => reducedMotion.matches || document.documentElement.dataset.lgMotion === 'off';
  const amount = () => MOTION[document.documentElement.dataset.lgMotion]?.[0] ?? 1;
  const placed = new WeakMap();
  const running = new WeakMap();
  const measure = (tabs) => {
    const tab = tabs.querySelector(":scope > [role='tab'][aria-selected='true']");
    if (!tab) return null;
    const outer = tabs.getBoundingClientRect();
    const box = tab.getBoundingClientRect();
    return box.width ? { start: box.left - outer.left, size: box.width } : null;
  };
  // Where the thumb is drawn now: its final box under whatever transform is playing.
  const drawn = (tabs) => {
    const run = running.get(tabs);
    if (!run || run.animation.playState !== 'running') return placed.get(tabs) ?? null;
    const m = new DOMMatrixReadOnly(getComputedStyle(tabs, '::before').transform);
    return { start: run.to.start + m.e, size: run.to.size * m.a };
  };
  const remember = (tabs) => { if (!placed.has(tabs) && !running.has(tabs)) { const box = measure(tabs); if (box) placed.set(tabs, box); } };
  const move = (tabs) => {
    const to = measure(tabs);
    if (!to) return;
    const from = drawn(tabs);
    running.get(tabs)?.animation.cancel();
    running.delete(tabs);
    placed.set(tabs, to);
    if (!from || off() || typeof tabs.animate !== 'function') return;
    if (Math.abs(from.start - to.start) < 0.5 && Math.abs(from.size - to.size) < 0.5) return;
    // The bar scrolls sideways when narrow, so the drop must stay inside its padding box: a
    // rebound past the end showed a scrollbar for a moment and cut the thumb off.
    const { frames, duration } = dropletFrames(from, to, amount(), 60, { min: 0, max: tabs.clientWidth });
    // Transform only: the origin is static in the sheet, because transform-origin in a keyframe
    // cannot run on the compositor and takes the whole animation to the main thread with it.
    const animation = tabs.animate(frames.map((f) => ({
      offset: f.offset,
      transform: `translateX(${f.shift.toFixed(2)}px) scale(${f.along.toFixed(4)}, ${f.across.toFixed(4)})`,
    })), { pseudoElement: '::before', duration: duration * 1000, easing: 'linear' });
    running.set(tabs, { animation, to });
    animation.finished.then(() => { if (running.get(tabs)?.animation === animation) running.delete(tabs); }, () => {});
  };
  // The thumb's box before a change: a tab bar seen for the first time has none yet.
  const before = (event) => {
    const tabs = event.target instanceof Element ? event.target.closest(TABS) : null;
    if (tabs) remember(tabs);
  };
  for (const tabs of document.querySelectorAll(TABS)) remember(tabs);
  const observer = new MutationObserver((records) => {
    const moved = new Set();
    for (const record of records) {
      const tabs = record.target.parentElement;
      if (tabs?.matches(TABS) && record.target.getAttribute('aria-selected') === 'true') moved.add(tabs);
    }
    for (const tabs of moved) move(tabs);
  });
  observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
  document.addEventListener('pointerdown', before, { capture: true, passive: true });
  document.addEventListener('keydown', before, true);
  return () => {
    observer.disconnect();
    document.removeEventListener('pointerdown', before, { capture: true });
    document.removeEventListener('keydown', before, true);
    for (const tabs of document.querySelectorAll(TABS)) running.get(tabs)?.animation.cancel();
  };
}

/**
 * The first message of a session. The shell swaps the start page for the conversation in a
 * single frame: the composer jumps to the bottom, the title is gone, the messages are there.
 * It keeps the same elements through the swap, so this plays it as one movement instead. The
 * glass falls from where it was to its seat on the spring, the title and the row above it
 * fade away, the messages rise in behind it, and the water feels it: koi-pond listens for
 * dsh-glass:splash, and without that bundle the event simply goes unheard.
 *
 * A send is only known once the phase changes, and by then the old position and the title
 * are gone, so the position is noted and the title copied when a send is asked for. A press
 * that sends nothing, an empty composer, leaves them to expire.
 */
/**
 * The composer floats over the conversation, and its glass answers what is behind it. A scroll
 * position says so without reading any pixels: at the bottom the last turn ends above the card,
 * and any further up there is text under it. Only the composer: the header's controls sit over
 * the top of the sheet, where nothing passes behind them.
 */
export function mountDepth() {
  const PANES = "[class*='an3WzG_scrollBody'], [class*='xeixwq_tablePane']";
  /** A little short of the bottom still counts as the bottom. */
  const EDGE = 24;
  /** Changing session and a growing reply move the content without any scroll. */
  const LOOK_MS = 500;
  let frame = 0;
  const check = () => {
    frame = 0;
    const card = document.querySelector('[data-composer-card]');
    if (!card) return;
    const over = [...document.querySelectorAll(PANES)].some((pane) => pane.scrollHeight - pane.scrollTop - pane.clientHeight > EDGE);
    card.toggleAttribute('data-lg-over', over);
  };
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(check);
  };
  const timer = setInterval(() => {
    if (!document.hidden) check();
  }, LOOK_MS);
  document.addEventListener('scroll', onScroll, { capture: true, passive: true });
  return () => {
    clearInterval(timer);
    cancelAnimationFrame(frame);
    document.removeEventListener('scroll', onScroll, { capture: true });
    document.querySelector('[data-composer-card]')?.removeAttribute('data-lg-over');
  };
}

/**
 * Koi swim out from under what is being written. Only with words in the composer, not on
 * focus: DSH focuses it by itself, and koi reading through an idle sheet of glass are the point
 * of the glass.
 */
export function mountWriting() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const NUDGE_MS = 900;
  let marked = null;
  let timer = 0;
  let lastNudge = -Infinity;
  let queued = 0;
  const still = () => reducedMotion.matches || document.documentElement.dataset.lgMotion === 'off';
  const written = (card) => {
    const editor = card.querySelector("[contenteditable='true'], textarea");
    return !!editor && (editor.value ?? editor.textContent).trim() !== '';
  };
  const mark = (card) => {
    if (marked === card) return;
    marked?.removeAttribute('data-koi-steer');
    card?.setAttribute('data-koi-steer', '');
    marked = card;
  };
  // Sending empties the editor without an input event, so keep looking while it holds words.
  const watch = () => {
    if (!marked?.isConnected || !written(marked) || still()) mark(null);
    if (!marked) {
      clearInterval(timer);
      timer = 0;
    }
  };
  const felt = (card) => {
    queued = 0;
    if (still()) return;
    mark(written(card) ? card : null);
    if (marked) timer ||= setInterval(watch, 400);
    const now = performance.now();
    if (!marked || now - lastNudge < NUDGE_MS) return;
    lastNudge = now;
    const { left, top, width, height } = card.getBoundingClientRect();
    window.dispatchEvent(new CustomEvent('dsh-glass:writing', { detail: { left, top, width, height } }));
  };
  // The editor takes a first character in beforeinput and never sends input for it, and the
  // text is only there a moment later, so look on the next frame.
  const onInput = (event) => {
    const card = event.target instanceof Element ? event.target.closest('[data-composer-card]') : null;
    if (card && !queued) queued = requestAnimationFrame(() => felt(card));
  };
  document.addEventListener('beforeinput', onInput, true);
  document.addEventListener('input', onInput, true);
  return () => {
    document.removeEventListener('beforeinput', onInput, true);
    document.removeEventListener('input', onInput, true);
    cancelAnimationFrame(queued);
    clearInterval(timer);
    mark(null);
  };
}
