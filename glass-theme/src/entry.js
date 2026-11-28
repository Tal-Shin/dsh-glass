/**
 * Awakening, continuity, home: the boot handoff, entering the start page and coming back to it
 * from a conversation run as one transition with one owner.
 */
import { PAGE_MS, PART_MS, RISE, appleSpring, createMotionPlayer } from './motion.js';

/**
 * The startup veil leaves the page once it has faded out. Its sheet hides it with
 * `body:not(:has([data-dsh-boot-spinner]))`, which needs no script and still steps aside for a
 * failure card. But that rule, left in the page, makes the browser recheck all of body after
 * every DOM change: in a conversation each scroll frame restyled about 3,000 elements
 * (2026-11-28, DSH 0.2.2-rc.5, 180 Hz display: 50-62 fps, and 170-176 fps without the rule).
 * So once the spinner is gone and the veil no longer renders, the veil and its sheet go. This
 * runs whatever the motion setting is, because the veil is there either way.
 */
export function retireBootVeil() {
  let timer = 0;
  const sheet = () => [...document.querySelectorAll('style')]
    .find((style) => style.textContent.includes('#dsh-boot') && style.textContent.includes('[data-dsh-boot-spinner]'));
  const check = () => {
    timer = 0;
    const veil = document.getElementById('dsh-boot');
    if (!veil && !sheet()) return;
    // Still loading: the veil is covering the shell's card.
    if (document.querySelector('[data-dsh-boot-spinner]')) { timer = setTimeout(check, 250); return; }
    // Fading out: display turns to none only when the fade has finished, so nothing jumps.
    if (veil && getComputedStyle(veil).display !== 'none') { timer = setTimeout(check, 100); return; }
    veil?.remove();
    sheet()?.remove();
  };
  check();
  return () => clearTimeout(timer);
}

/** Cold start, first send, return home, sessions and settings share one motion owner.
    Input never changes playback speed. Navigation replaces the old transition immediately. */
export function mountEntry() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const html = document.documentElement;
  const player = createMotionPlayer();
  const FRESH_MS = 1500;
  const NAV = "[data-slot='sidebar'], [data-slot^='sidebar.'], [data-conversation-tabs], a[href]";
  let intent = null;
  let timer = 0;
  let warmFrame = 0;
  let goneAt = 0;
  let disposed = false;
  const off = () => reducedMotion.matches || html.dataset.lgMotion === 'off';
  const lift = () => { delete html.dataset.lgEntry; };
  // Initial shell hydration is not navigation. Keep ownership until the whale has
  // handed over, unless the user actually navigates or the destination changes.
  const boot = document.querySelector('#dsh-boot');
  const bootStyle = boot ? getComputedStyle(boot) : null;
  const bootVisible = boot && (document.querySelector('[data-dsh-boot-spinner]')
    || bootStyle.display !== 'none' && bootStyle.visibility !== 'hidden');
  let booting = performance.getEntriesByType('navigation')[0]?.type === 'navigate'
    && !!bootVisible && !boot.dataset.lgBootClaimed && !off();
  if (booting) boot.dataset.lgBootClaimed = 'true';
  let bootRoot = null;
  const releaseBoot = () => { booting = false; bootRoot = null; lift(); };
  const read = () => {
    const main = document.querySelector('[data-slot="main"]');
    const root = main?.querySelector("[class*='an3WzG_root']") ?? null;
    const content = main?.firstElementChild;
    const selected = document.querySelector("[data-slot='sidebar'] [aria-selected='true'], [data-slot^='sidebar.'] [aria-current='page']");
    return {
      main, root, content, phase: root?.dataset.phase,
      card: root?.querySelector('[data-composer-card]'),
      view: root?.querySelector("[class*='an3WzG_viewArea']") ?? content,
      selection: `${selected?.getAttribute('data-session-id') ?? selected?.textContent ?? ''}|${root?.querySelector("[data-conversation-tabs] [aria-selected='true']")?.textContent ?? ''}`,
      title: document.title,
      heading: main?.querySelector('h1, h2')?.textContent,
    };
  };
  let previous = read();
  const incoming = (element, reach = 4) => {
    if (!element) return null;
    // Fading an ancestor of a glass layer disconnects its filter from the backdrop.
    const glass = element.matches('[data-composer-card], [data-lg-lens]') || element.querySelector('[data-composer-card], [data-lg-glass]');
    const start = { translate: `0 ${reach}px`, ...(glass ? {} : { opacity: .94 }) };
    const end = { translate: '0 0', ...(glass ? {} : { opacity: 1 }) };
    return element.animate([start, end], { duration: PART_MS, easing: RISE });
  };
  const snapshotParts = (root) => [...(root?.querySelectorAll("[class*='WOwLGG_root'], [class*='an3WzG_heroWorkspaceRow']") ?? [])]
    .map((part) => ({ copy: part.cloneNode(true), box: part.getBoundingClientRect() }))
    .filter(({ box }) => box.width && box.height);
  const arm = (kind) => {
    const before = read();
    if (!before.main) return;
    intent = { before, kind, at: performance.now(), box: before.card?.getBoundingClientRect(), parts: kind === 'send' ? snapshotParts(before.root) : [] };
  };
  const onDown = (event) => {
    if (event.button !== 0 || !(event.target instanceof Element)) return;
    if (event.target.closest("[data-composer-card] button[class*='_primary']")) arm('send');
    else if (event.target.closest(NAV)) arm('navigate');
  };
  const onKey = (event) => {
    if (event.isComposing) return;
    if (event.key === 'Enter' && !event.shiftKey && event.target instanceof Element && event.target.closest('[data-composer-card]')) arm('send');
    else if ((event.ctrlKey || event.metaKey) && ['n', ',', 'Tab', 'PageUp', 'PageDown'].includes(event.key) || event.altKey && ['ArrowLeft', 'ArrowRight'].includes(event.key)
      || ['Enter', ' '].includes(event.key) && event.target instanceof Element && event.target.closest(NAV)) arm('navigate');
  };
  const transition = (before, next, action) => {
    // Sample the previous visual position at input time, then remove its old transform
    // before measuring the new layout. This carries a rapid reversal from the visible box.
    player.cancel();
    clearTimeout(timer);
    cancelAnimationFrame(warmFrame);
    releaseBoot();
    if (off()) return;
    const animations = [];
    const copies = [];
    const heroBoundary = before.phase === 'hero' && next.phase === 'active' || before.phase === 'active' && next.phase === 'hero';
    const from = action?.box;
    if (heroBoundary && from && next.card) {
      const to = next.card.getBoundingClientRect();
      const { easing, ms } = appleSpring();
      if (to.width && to.height) animations.push(next.card.animate([
        { translate: `${(from.left + from.width / 2 - to.left - to.width / 2).toFixed(1)}px ${(from.top + from.height / 2 - to.top - to.height / 2).toFixed(1)}px` },
        { translate: '0 0' },
      ], { duration: Math.min(ms * 1.1, PAGE_MS), easing }));
    }
    if (next.phase === 'hero') {
      animations.push(incoming(next.root?.querySelector("[class*='WOwLGG_root']")), incoming(next.root?.querySelector("[class*='an3WzG_heroWorkspaceRow']")));
    } else animations.push(incoming(next.view));
    if (before.phase === 'hero' && next.phase === 'active' && action?.kind === 'send') {
      for (const { copy, box } of action.parts) {
        copy.style.cssText += `;position:fixed;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;margin:0;z-index:20;pointer-events:none`;
        copy.setAttribute('aria-hidden', 'true');
        copy.inert = true;
        copy.removeAttribute('id');
        for (const child of copy.querySelectorAll('[id]')) child.removeAttribute('id');
        document.body.append(copy);
        copies.push(copy);
        animations.push(copy.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 -4px' }], { duration: PART_MS, easing: 'ease-out', fill: 'forwards' }));
      }
      if (from) window.dispatchEvent(new CustomEvent('dsh-glass:splash', { detail: { left: from.left, top: from.top, width: from.width, height: from.height } }));
    }
    player.play(animations, () => copies.forEach((copy) => copy.remove()));
  };
  const onChange = (records) => {
    const action = intent && performance.now() - intent.at < FRESH_MS ? intent : null;
    if (!action) intent = null;
    // Streamed message children do not schedule page transitions or document scans.
    const relevant = action || !previous.content?.isConnected || previous.root && !previous.root.isConnected
      || records.some((record) => record.type === 'attributes' && record.attributeName === 'data-phase'
        || record.type === 'childList' && (record.target === previous.main || record.target instanceof Element && record.target.matches('[data-slot="main"]')));
    if (!relevant) return;
    const next = read();
    if (!next.main || next.phase === 'settling') return;
    if (booting && !action) {
      previous = next;
      // A restored conversation has no home whale to land on. A replaced home
      // must not leave an animation running against detached elements either.
      if (next.phase === 'active' || bootRoot && next.root !== bootRoot) {
        clearTimeout(timer);
        cancelAnimationFrame(warmFrame);
        player.cancel();
        releaseBoot();
      }
      return;
    }
    const before = action?.before ?? previous;
    const changed = next.content !== previous.content || next.root !== previous.root || next.phase !== previous.phase || next.view !== previous.view
      || action && (next.selection !== before.selection || next.title !== before.title || next.heading !== before.heading);
    previous = next;
    if (!changed) return;
    intent = null;
    transition(before, next, action);
  };

  /* Cold launch has its own choreography; menu/control timings must not compress it. */
  const enter = (root, fish, mark) => {
    player.cancel();
    bootRoot = root;
    const at = mark.getBoundingClientRect();
    const to = fish.getBoundingClientRect();
    const from = { left: at.left + at.width * .02, top: at.top + at.height * .14, width: at.width * .967, height: at.height * .726 };
    if (!from.width || !to.width) return releaseBoot();
    // Match the page's paper before fading the veil, avoiding a colour jump at handoff.
    const veil = document.querySelector('#dsh-boot .dsh-boot-sheet');
    const paper = getComputedStyle(document.body);
    if (veil) {
      veil.style.backgroundColor = paper.backgroundColor;
      veil.style.backgroundImage = paper.backgroundImage;
    }
    // Fast launches may catch the boot mark during its own arrival fade. Preserve its
    // visible opacity when replacing it with a flight copy above the veil.
    let opacity = 1;
    for (let node = mark; node instanceof Element; node = node.parentElement) {
      const alpha = Number.parseFloat(getComputedStyle(node).opacity);
      if (Number.isFinite(alpha)) opacity *= alpha;
      if (node.id === 'dsh-boot') break;
    }
    const copy = document.createElement('div');
    copy.setAttribute('data-lg-whale', '');
    copy.setAttribute('aria-hidden', 'true');
    copy.style.cssText = `position:fixed;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;z-index:2147483001;pointer-events:none;transform-origin:0 0;will-change:transform;color:${getComputedStyle(fish).color}`;
    const drawing = fish.cloneNode(true);
    drawing.removeAttribute('class');
    drawing.style.cssText = 'display:block;width:100%;height:100%';
    copy.append(drawing);
    document.body.append(copy);
    html.dataset.lgEntry = 'run';
    const flight = 420, handoff = 80, duration = flight + handoff;
    const land = flight / duration;
    const arrive = (element, delay, reach) => element?.animate(
      [{ opacity: 0, translate: `0 ${reach}px` }, { opacity: 1, translate: '0 0' }],
      { duration: 260, delay, easing: RISE, fill: 'backwards' },
    );
    const card = root.querySelector('[data-composer-card]');
    const animations = [];
    try {
      animations.push(copy.animate([{ transform: 'translate(0, 0) scale(1)' }, { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})` }], { duration: flight, easing: RISE, fill: 'forwards' }));
      animations.push(copy.animate([{ opacity }, { opacity: 1, offset: .2 }, { opacity: 1, offset: land }, { opacity: 0 }], { duration, fill: 'forwards' }));
      // Crossfade only after landing. The real fish and copy share exactly one position.
      animations.push(fish.animate([{ opacity: 0 }, { opacity: 0, offset: land }, { opacity: 1 }], { duration }));
      animations.push(arrive(root.querySelector("[class*='WOwLGG_titleGroup']"), 60, 8));
      animations.push(arrive(root.querySelector("[class*='an3WzG_heroWorkspaceRow']"), 100, 8));
      // Do not fade the glass card or any ancestor of its backdrop filter.
      animations.push(card?.animate([{ translate: '0 12px' }, { translate: '0 0' }], { duration: 320, delay: 80, easing: RISE, fill: 'backwards' }));
      for (const part of card?.children ?? []) {
        if (!part.matches('[data-lg-glass], [data-lg-sheen]')) animations.push(arrive(part, 120, 0));
      }
      player.play(animations, () => { copy.remove(); releaseBoot(); });
    } catch (error) {
      for (const animation of animations) if (animation) { animation.finished.catch(() => {}); animation.cancel(); }
      copy.remove();
      releaseBoot();
      throw error;
    }
  };
  const warm = (next, fish, mark) => {
    html.dataset.lgEntry = 'warm';
    let frames = 0;
    let stable = 0;
    let last = '';
    const begin = () => {
      clearTimeout(timer);
      timer = 0;
      cancelAnimationFrame(warmFrame);
      warmFrame = 0;
      if (disposed || !booting || !next.root.isConnected || next.root.dataset.phase !== 'hero' || off()) return releaseBoot();
      try { enter(next.root, fish, mark); }
      catch (error) { player.cancel(); releaseBoot(); console.error('[glass-theme] entry failed', error); }
    };
    const count = () => {
      warmFrame = 0;
      const parts = [fish, next.card].filter(Boolean);
      const boxes = parts.map((part) => part.getBoundingClientRect());
      const ready = boxes.every((box) => box.width > 0 && box.height > 0) && mark.complete !== false;
      const key = boxes.flatMap((box) => [box.left, box.top, box.width, box.height].map((n) => n.toFixed(1))).join(',');
      stable = ready && key === last ? stable + 1 : 0;
      last = key;
      frames++;
      if (frames >= 3 && stable >= 2) begin();
      else warmFrame = requestAnimationFrame(count);
    };
    // Draw the real homepage under the veil before revealing it. Never keep a working
    // app covered indefinitely if fonts or plugin slots continue changing its layout.
    timer = setTimeout(begin, 160);
    warmFrame = requestAnimationFrame(count);
  };
  const waitForHome = () => {
    timer = 0;
    if (disposed) return;
    if (!document.querySelector('[data-dsh-boot-spinner]')) {
      goneAt ||= performance.now();
      const next = read();
      const fish = next.root?.querySelector("svg[class*='WOwLGG_fish']");
      const mark = [...document.querySelectorAll('#dsh-boot .dsh-boot-mark')].find((image) => image.getBoundingClientRect().width > 0);
      if (next.phase === 'hero' && fish && mark) return warm(next, fish, mark);
      if (next.phase === 'active' || performance.now() - goneAt >= 500) return releaseBoot();
    }
    timer = setTimeout(waitForHome, 16);
  };
  if (booting) {
    html.dataset.lgEntry = 'hold';
    waitForHome();
  }
  const settle = () => { clearTimeout(timer); cancelAnimationFrame(warmFrame); player.cancel(); releaseBoot(); };
  document.addEventListener('pointerdown', onDown, { capture: true, passive: true });
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', settle);
  reducedMotion.addEventListener('change', settle);
  const observer = new MutationObserver(onChange);
  observer.observe(document.body, { childList: true, attributes: true, attributeFilter: ['data-phase', 'aria-selected', 'aria-current'], subtree: true });
  return () => {
    disposed = true;
    clearTimeout(timer);
    cancelAnimationFrame(warmFrame);
    document.removeEventListener('pointerdown', onDown, { capture: true });
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', settle);
    reducedMotion.removeEventListener('change', settle);
    observer.disconnect();
    player.cancel();
    releaseBoot();
  };
}
