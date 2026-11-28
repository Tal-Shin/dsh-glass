/** The lens on each glass surface: its SVG backdrop filter, its sheen, and the press response. */
import {
  SVG_NS, BEND_LIMIT, cornerExponent, glassField, lensMap, sheenMap, SURFACES, SURFACE_SELECTOR,
  lensMapScale,
} from './maps.js';
import { springCurve, stepSpring } from '../motion.js';

/**
 * Liquid glass on each surface in SURFACES. Per surface: a backdrop filter that frosts the
 * middle and bends a sharper picture at the rim, and a sheen lit from one direction. The
 * light leans towards the pointer over a surface; a press squashes or swells it and springs
 * back, with the sheen brightening and the rim bending harder in step.
 *   options.strength()    glass strength, 1 at the default
 *   options.blur(name)    frosting in the middle of that kind of surface, in px
 *   options.motion()      0 for no press motion, 1 at the standard setting
 */
export function mountLens(options) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  document.body.append(svg);
  const lenses = new Map();
  const maps = new Map();
  let serial = 0;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  const primitive = (tag, attributes) => {
    const element = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
    return element;
  };
  // The size, corner and density decide the maps. Recent ones are kept: a menu opens at the
  // same size every time, and a card that remounts on navigation comes back at its size.
  const mapsFor = (width, height, radius, exponent, bezel, dpr, reach, ramp) => {
    const key = [width, height, radius, exponent, bezel, dpr, reach, ramp].join('/');
    let entry = maps.get(key);
    // A menu settles a pixel or two after it opens, so an exact key missed every time and the
    // maps were drawn again on the main thread (about 22 ms) as it appeared. Within 2px the
    // filter stretches a cached map to fit, as it does while a card is being resized.
    if (!entry) {
      for (const [cachedKey, cached] of maps) {
        const [w, h, r, e, b, d, rc, rp] = cachedKey.split('/').map(Number);
        if (r === radius && e === exponent && b === bezel && d === dpr && rc === reach
          && Math.abs(w - width) <= 2 && Math.abs(h - height) <= 2 && Math.abs(rp - ramp) <= 1) { entry = cached; break; }
      }
    }
    if (!entry) {
      const scale = lensMapScale(width + 2 * reach, height + 2 * reach);
      entry = {
        lens: lensMap(glassField(width, height, radius, exponent, scale, reach), bezel, reach > 0, ramp, scale),
        scale,
        sheen: blobUrl(sheenMap(glassField(width, height, radius, exponent, dpr), bezel)),
      };
      maps.set(key, entry);
      if (maps.size > 12) {
        const [oldKey, old] = maps.entries().next().value;
        maps.delete(oldKey);
        if (![...lenses.values()].some((lens) => lens.sheenUrl === old.sheen)) URL.revokeObjectURL(old.sheen);
      }
    }
    return entry;
  };
  // The sheen map reaches CSS through --lg-sheen-map. As a data: URL it was 35 KB of text that
  // every restyle of the sheen rows substituted and parsed again: 4.2 ms each time the light
  // moved, under a pointer over the composer (2026-11-08). As a blob: URL it is a few dozen
  // characters, and the same restyle takes 0.6 ms.
  const blobUrl = (dataUrl) => {
    const bytes = Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (ch) => ch.charCodeAt(0));
    return URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
  };

  // Glass first, sheen over it; both after the surface's own content in the tree, under it
  // in paint order (z-index -1).
  const ensureLayers = (surface) => {
    for (const [name, child, count] of [['data-lg-glass', 'b', 1], ['data-lg-sheen', 'i', 4]]) {
      if (surface.querySelector(`:scope > [${name}]`)) continue;
      const layer = document.createElement('span');
      layer.setAttribute(name, '');
      layer.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < count; i++) layer.append(document.createElement(child));
      surface.append(layer);
    }
    const glass = surface.querySelector(':scope > [data-lg-glass]');
    const sheen = surface.querySelector(':scope > [data-lg-sheen]');
    if (glass.compareDocumentPosition(sheen) & Node.DOCUMENT_POSITION_PRECEDING) surface.append(sheen);
    // The composer's pointer glint, after the four light rows so their nth-child rules hold.
    if (surface.matches('[data-composer-card]') && !sheen.querySelector(':scope > s')) sheen.append(document.createElement('s'));
  };

  const build = (surface, entry) => {
    // The layers sit inside the border, so the maps match that box.
    const width = surface.clientWidth;
    const height = surface.clientHeight;
    if (width < 8 || height < 8) return;
    const style = getComputedStyle(surface);
    const radius = Math.max(0, (parseFloat(style.borderTopLeftRadius) || 0) - (parseFloat(style.borderTopWidth) || 0));
    const corner = style.getPropertyValue('corner-shape') || 'round';
    const exponent = cornerExponent(corner);
    const k = Math.min(options.strength(), 1.5);
    const frost = Math.round(options.blur(entry.kind.name));
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 3);
    const key = [width, height, radius, exponent, k, frost, dpr].join('/');
    ensureLayers(surface);
    if (entry.key === key) return;
    entry.key = key;
    // Wider than the corner: the curve is steepest in the outer few pixels, and a rim the
    // width of a small corner bends too little of the picture to be seen.
    const bezel = Math.max(4, Math.round(Math.min(Math.max(radius * 1.4, 16), 28, height / 3)));
    const reach = entry.kind.reach;
    // The blur eases off over the whole way from the middle to the edge, so no flat middle
    // is left with an outline of its own.
    const ramp = Math.max(bezel, Math.floor(Math.min(width, height) / 2));
    const { lens, sheen, scale: mapScale } = mapsFor(width, height, radius, exponent, bezel, dpr, reach, ramp);
    entry.bezel = bezel;
    entry.reach = reach;
    const W = width + 2 * reach;
    const H = height + 2 * reach;
    const filter = entry.filter;
    filter.replaceChildren();
    for (const [name, value] of Object.entries({ x: 0, y: 0, width: W, height: H, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' })) {
      filter.setAttribute(name, String(value));
    }
    const map = primitive('feImage', { x: 0, y: 0, width: W, height: H, preserveAspectRatio: 'none', result: 'lens' });
    map.setAttribute('href', lens);
    // A blur reads transparent past the filter's edge and would darken it; putting alpha back
    // to 1 keeps the average of what lies inside.
    const frostedFrom = (input, name) => {
      const transfer = primitive('feComponentTransfer', { in: input, result: name });
      transfer.append(primitive('feFuncA', { type: 'linear', slope: 0, intercept: 1 }));
      return [transfer];
    };
    // One pass for all colours. A pass per colour gives a faint fringe on the rim but costs
    // about 20 fps of scrolling behind the composer (209-218 against 234 on the bench). The
    // map stores .5 at full strength, so the scale is twice the largest shift in pixels.
    // Reaching out, the shift is held inside the reach; magnifying, under the fold at 1/3.
    entry.limit = reach > 0 ? 2 * Math.min(BEND_LIMIT * bezel, reach - 1) : 2 * bezel * 0.32;
    entry.scale = reach > 0 ? 2 * Math.min(bezel * Math.min(0.32 * k, BEND_LIMIT * 0.8), reach - 2) : 2 * bezel * Math.min(0.22 * k, 0.28);
    entry.passes = [];
    const bend = primitive('feDisplacementMap', { in: 'graded', in2: 'lens', scale: entry.scale.toFixed(1), xChannelSelector: 'R', yChannelSelector: 'G', result: 'edge' });
    entry.passes.push([bend, 1]);
    // The blur falls in a straight line from the middle, at full frost, to the edge, at a
    // quarter of it. A filter has no blur that varies across the picture, so it is built from
    // LEVELS blurs evenly spaced along that line, each pair of neighbours mixed in proportion:
    // neighbours this close cannot be told apart, so the line has no visible steps, and no
    // clear rim meets a frosted middle, which read as two panes laid on each other. The whole
    // graded picture is then bent once, so the rim bends the same glass the middle is made of.
    const LEVELS = 5;
    // The levels are mixed as they come out of the blur and the mix is evened out once at the
    // end, rather than each level on its own: one pass instead of one per level.
    const levels = Array.from({ length: LEVELS }, (_, k) =>
      primitive('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: Math.max(frost * (1 - 0.75 * (k / (LEVELS - 1))), 0.5).toFixed(2), result: `level${k}` }));
    const grading = [];
    for (let k = 1; k < LEVELS; k++) {
      // Level k takes over from level k-1 as nearness goes from (k-1)/(LEVELS-1) to k/(LEVELS-1).
      const weight = primitive('feComponentTransfer', { in: 'nearness', result: `weight${k}` });
      weight.append(primitive('feFuncA', { type: 'linear', slope: LEVELS - 1, intercept: -(k - 1) }));
      grading.push(
        weight,
        primitive('feComposite', { in: `level${k}`, in2: `weight${k}`, operator: 'in', result: `part${k}` }),
        primitive('feComposite', { in: `part${k}`, in2: k === 1 ? 'level0' : `graded${k - 1}`, operator: 'over', result: k === LEVELS - 1 ? 'gradedRaw' : `graded${k}` }),
      );
    }
    grading.push(...frostedFrom('gradedRaw', 'graded'));
    // A smaller map's coverage falls over 1/mapScale CSS pixels once stretched; steepen it
    // around its midpoint, which sits on the edge, back to one.
    const trim = [];
    if (mapScale < 1) {
      const sharpen = primitive('feComponentTransfer', { in: 'lens', result: 'outline' });
      const slope = 1 / mapScale;
      sharpen.append(primitive('feFuncA', { type: 'linear', slope: slope.toFixed(3), intercept: (0.5 - 0.5 * slope).toFixed(3) }));
      trim.push(sharpen);
    }
    filter.append(
      map,
      ...levels,
      primitive('feColorMatrix', { in: 'lens', type: 'matrix', values: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0', result: 'nearness' }),
      ...grading,
      bend,
      ...trim,
      primitive('feComposite', { in: 'edge', in2: mapScale < 1 ? 'outline' : 'lens', operator: 'in' }),
    );
    surface.style.setProperty('--lg-lens', `url(#${filter.id})`);
    surface.style.setProperty('--lg-lens-reach', `${reach}px`);
    surface.style.setProperty('--lg-sheen-map', `url("${sheen}")`);
    entry.sheenUrl = sheen;
    surface.style.setProperty('--lg-surface-radius', `${radius}px`);
    surface.style.setProperty('--lg-surface-corner', corner);
    surface.setAttribute('data-lg-lens', '');
    entry.bent = -1;
    render(entry);
  };

  // Redrawing the maps costs several milliseconds, too much for every frame of a panel
  // drag. The current ones stretch to fit until the size settles.
  const resize = new ResizeObserver((entries) => {
    for (const item of entries) {
      const entry = lenses.get(item.target);
      if (!entry) continue;
      grow(entry);
      const { clientWidth: width, clientHeight: height } = item.target;
      const reach = entry.reach ?? 0;
      for (const element of [entry.filter, entry.filter.querySelector('feImage')]) {
        element?.setAttribute('width', String(width + 2 * reach));
        element?.setAttribute('height', String(height + 2 * reach));
      }
      clearTimeout(entry.timer);
      // Drawing new maps holds the main thread for 30-40 ms. While the glass is following a
      // new line it waits until the glass has arrived, so the motion has no stall in it.
      const settle = Math.max(60, (entry.growUntil ?? 0) - performance.now() + 20);
      entry.timer = setTimeout(() => build(item.target, entry), settle);
    }
  });
  const INLINE = ['--lg-lens', '--lg-lens-reach', '--lg-sheen-map', '--lg-surface-radius', '--lg-surface-corner', '--lg-light-x', '--lg-light-y', '--lg-sheen-boost', 'scale'];
  const attach = (surface) => {
    if (lenses.has(surface)) return ensureLayers(surface);
    const kind = SURFACES.find((candidate) => surface.matches(candidate.selector));
    if (!kind) return;
    const filter = document.createElementNS(SVG_NS, 'filter');
    filter.id = `lg-lens-${++serial}`;
    svg.append(filter);
    const entry = { surface, kind, filter, key: '', timer: 0, scale: 0, limit: 0, passes: [], bent: -1, light: [...REST], aim: [...REST], written: '' };
    lenses.set(surface, entry);
    surface.setAttribute('data-lg-surface', kind.name);
    resize.observe(surface);
    build(surface, entry);
    if (kind.name === 'menu') bud(entry);
  };
  const detach = (surface) => {
    const entry = lenses.get(surface);
    if (!entry) return;
    resize.unobserve(surface);
    clearTimeout(entry.timer);
    entry.squash?.cancel();
    entry.glow?.cancel();
    cancelAll(entry.grow);
    cancelAll(entry.bud);
    surface.querySelector(':scope > [data-lg-sheen] > u')?.remove();
    entry.filter.remove();
    lenses.delete(surface);
    for (const layer of surface.querySelectorAll(':scope > :is([data-lg-glass], [data-lg-sheen])')) layer.remove();
    for (const name of INLINE) surface.style.removeProperty(name);
    surface.removeAttribute('data-lg-lens');
    surface.removeAttribute('data-lg-surface');
    if (pressed === surface) pressed = null;
    if (pointer?.surface === surface) pointer = null;
  };
  const scan = () => {
    const found = new Set(document.querySelectorAll(SURFACE_SELECTOR));
    for (const surface of found) attach(surface);
    for (const surface of [...lenses.keys()]) if (!found.has(surface) || !surface.isConnected) detach(surface);
  };
  let pending = 0;
  const added = new Set();
  const repair = new Set();
  let removed = false;
  const LAYERS = '[data-lg-glass], [data-lg-sheen]';
  const owned = (node) => node === svg || svg.contains(node) || !!node.closest(LAYERS);
  const flush = () => {
    pending = 0;
    // Only a few surfaces are tracked, regardless of the transcript's length.
    if (removed) for (const surface of [...lenses.keys()]) {
      if (!surface.isConnected || !surface.matches(SURFACE_SELECTOR)) detach(surface);
    }
    removed = false;
    for (const root of added) {
      if (!root.isConnected || owned(root)) continue;
      // A parent and its children can arrive in different records in one frame.
      let parent = root.parentElement;
      while (parent && !added.has(parent)) parent = parent.parentElement;
      if (parent) continue;
      if (root.matches(SURFACE_SELECTOR)) attach(root);
      for (const surface of root.querySelectorAll(SURFACE_SELECTOR)) attach(surface);
    }
    added.clear();
    for (const surface of repair) if (surface.isConnected && lenses.has(surface)) ensureLayers(surface);
    repair.clear();
  };
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      const target = record.target;
      // Filter/map writes and our glass layers never introduce shell surfaces.
      if (!(target instanceof Element) || owned(target)) continue;
      for (const node of record.addedNodes) if (node instanceof Element && !owned(node)) added.add(node);
      for (const node of record.removedNodes) {
        if (!(node instanceof Element)) continue;
        if (lenses.has(target) && node.matches(LAYERS)) repair.add(target);
        else if (!node.matches(LAYERS) && node !== svg) removed = true;
      }
    }
    // A menu gets its glass before its first frame, not one or more frames later: until then
    // the shell's own flat material showed, and the change to glass read as a second pane.
    // The shell adds each menu straight to body as the material itself, so no subtree is
    // searched for it, and streaming text pays nothing for this.
    if ([...added].some((node) => node.isConnected && node.matches('[data-menu-material]'))) {
      cancelAnimationFrame(pending);
      flush();
      return;
    }
    if (!pending && (added.size || repair.size || removed)) pending = requestAnimationFrame(flush);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  // The middle's frosting differs between light and dark.
  const theme = new MutationObserver(() => { for (const [surface, entry] of lenses) build(surface, entry); });
  theme.observe(document.body, { attributes: true, attributeFilter: ['data-ds-dark-theme'] });

  /* Light and press. One light, above and a little to the left, for every surface; the one
     under the pointer leans it towards the pointer. A press is a damped spring: the surface
     squashes or swells, the sheen brightens, the rim bends harder and the light gathers at
     the press; on release it overshoots a touch and settles. */
  const REST = [-0.38, -0.92];
  const spring = { value: 0, velocity: 0, target: 0, surface: null };
  let pressed = null;
  let pointer = null;
  let frame = 0;
  let last = 0;
  const still = () => reducedMotion.matches || !finePointer.matches;
  const aimFor = (entry) => {
    const focus = pressed ?? pointer?.surface;
    if (entry.surface !== focus || !pointer || still()) return REST;
    const box = entry.surface.getBoundingClientRect();
    const pull = 1 + (spring.surface === entry.surface ? spring.value : 0);
    const vx = Math.max(-1, Math.min(1, (pointer.x - (box.left + box.width / 2)) / (box.width / 2))) * pull;
    const vy = Math.max(-1, Math.min(1, (pointer.y - (box.top + box.height / 2)) / (box.height / 2))) * pull;
    const x = REST[0] * 0.55 + vx;
    const y = REST[1] * 0.55 + vy;
    const len = Math.hypot(x, y) || 1;
    return [x / len, y / len];
  };
  const render = (entry) => {
    const { surface } = entry;
    // The light and the press boost go on the sheen layer, the only thing that reads them.
    // Written on the surface they were inherited by everything inside it, and the composer's
    // whole subtree was restyled every frame: 8 ms of a 240 Hz display's 4.2 ms frame.
    let sheen = entry.sheen;
    if (!sheen?.isConnected || sheen.parentElement !== surface) {
      sheen = entry.sheen = surface.querySelector(':scope > [data-lg-sheen]');
      entry.written = '';
    }
    const lightKey = `${entry.light[0].toFixed(3)},${entry.light[1].toFixed(3)}`;
    if (sheen && entry.written !== lightKey) {
      entry.written = lightKey;
      sheen.style.setProperty('--lg-light-x', entry.light[0].toFixed(3));
      sheen.style.setProperty('--lg-light-y', entry.light[1].toFixed(3));
    }
    // The squash itself is played on the compositor by squash(); the spring here only
    // brightens the sheen and bends the rim harder in step with it.
    const p = spring.surface === surface ? spring.value : 0;
    if (Math.abs(p) > 0.001 && entry.kind.press) {
      sheen?.style.setProperty('--lg-sheen-boost', (1 + 0.35 * p).toFixed(3));
      entry.pressing = true;
    } else if (entry.pressing) {
      entry.pressing = false;
      sheen?.style.removeProperty('--lg-sheen-boost');
    }
    const bent = Math.min(1 + 0.25 * p, entry.limit / Math.max(entry.scale, 0.001));
    if (entry.bent !== bent) {
      entry.bent = bent;
      for (const [element, strength] of entry.passes) element.setAttribute('scale', (entry.scale * strength * bent).toFixed(1));
    }
  };
  const tick = (now) => {
    frame = 0;
    const dt = Math.min(Math.max((now - last) / 1000, 0), 1 / 30);
    last = now;
    const ease = 1 - Math.exp(-dt / 0.09);
    // Same damping as the CSS spring; the analytic step also behaves consistently at
    // 60/120/165 Hz, without Euler integration changing the feel with the refresh rate.
    stepSpring(spring, dt);
    const settled = Math.abs(spring.value - spring.target) < 0.002 && Math.abs(spring.velocity) < 0.01;
    if (settled) { spring.value = spring.target; spring.velocity = 0; }
    let resting = settled;
    // Every layout read before any write: a read after a write makes the browser restyle
    // there and then, once per surface, instead of once for the frame.
    const aims = [];
    for (const entry of lenses.values()) aims.push(aimFor(entry));
    let index = 0;
    for (const entry of lenses.values()) {
      const aim = aims[index++];
      entry.light[0] += (aim[0] - entry.light[0]) * ease;
      entry.light[1] += (aim[1] - entry.light[1]) * ease;
      if (Math.hypot(aim[0] - entry.light[0], aim[1] - entry.light[1]) >= 0.002) resting = false;
      render(entry);
    }
    if (settled && spring.target === 0) spring.surface = null;
    if (!resting) frame = requestAnimationFrame(tick);
    else last = 0;
  };
  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const surfaceAt = (event) => {
    const found = event.target instanceof Element ? event.target.closest(SURFACE_SELECTOR) : null;
    return found && lenses.has(found) ? found : null;
  };

  /* Liquid behaviour, all on the compositor, so it keeps the display's rate while the shell
     works. calm() is reduced motion or the motion setting at off. */
  const calm = () => reducedMotion.matches || options.motion() <= 0;
  const layersOf = (surface) => [...surface.querySelectorAll(':scope > :is([data-lg-glass], [data-lg-sheen])')];
  const cancelAll = (list) => { for (const animation of list ?? []) animation.cancel(); };

  // Surface tension: in quickly and without a rebound, like a finger meeting a liquid's skin;
  // out on a looser spring that runs past rest once and gathers itself.
  const PRESS_IN = springCurve(0.16, 0.9);
  const PRESS_OUT = springCurve(0.42, 0.5);
  const squash = (entry, on) => {
    const { surface } = entry;
    if (typeof surface.animate !== 'function') return;
    const now = getComputedStyle(surface).scale;
    entry.squash?.cancel();
    entry.squash = null;
    const m = Math.min(Math.max(0, options.motion()), 1.6);
    const to = !on ? '1' : entry.kind.press === 'swell'
      ? `${(1 + 0.03 * Math.min(m, 1.2)).toFixed(4)}`
      : `${(1 + 0.005 * m).toFixed(4)} ${(1 - 0.012 * m).toFixed(4)}`;
    const from = now === 'none' ? '1' : now;
    if (from === to) return;
    const curve = on ? PRESS_IN : PRESS_OUT;
    entry.squash = surface.animate([{ scale: from }, { scale: to }], { duration: curve.duration * 1000, easing: curve.easing, fill: on ? 'forwards' : 'none' });
    entry.squash.finished.catch(() => {});
  };

  // Light gathering under the finger, inside the glass, then spreading out and fading on
  // release, as a press on a water-filled skin would. Reduced motion keeps the light, not the
  // spread.
  const BLOOM_IN = springCurve(0.3, 0.9);
  const bloom = (entry, at) => {
    const sheen = entry.surface.querySelector(':scope > [data-lg-sheen]');
    if (!sheen || typeof sheen.animate !== 'function') return;
    let glow = sheen.querySelector(':scope > u');
    if (!glow) { glow = document.createElement('u'); sheen.append(glow); }
    const spread = !reducedMotion.matches;
    if (at) {
      entry.glow?.cancel();
      const box = entry.surface.getBoundingClientRect();
      const size = Math.min(320, Math.max(80, box.height * 2.4));
      glow.style.left = `${at.x - box.left}px`;
      glow.style.top = `${at.y - box.top}px`;
      glow.style.width = `${size}px`;
      glow.style.height = `${size}px`;
      entry.glow = glow.animate(spread ? [{ opacity: 0, transform: 'scale(.35)' }, { opacity: 1, transform: 'scale(1)' }] : [{ opacity: 0 }, { opacity: 1 }],
        { duration: BLOOM_IN.duration * 1000, easing: BLOOM_IN.easing, fill: 'forwards' });
    } else {
      if (!entry.glow) return;
      const look = getComputedStyle(glow);
      const from = { opacity: look.opacity, transform: look.transform === 'none' ? 'scale(1)' : look.transform };
      entry.glow.cancel();
      entry.glow = glow.animate([from, spread ? { opacity: 0, transform: 'scale(1.3)' } : { opacity: 0, transform: from.transform }],
        { duration: 420, easing: 'cubic-bezier(.2, .7, .3, 1)' });
      const fading = entry.glow;
      fading.finished.then(() => { if (entry.glow === fading) entry.glow = null; }, () => {});
    }
  };

  // A drop filling up: when the composer gains or loses a line its glass follows on the
  // liquid spring from the edge that stayed put, instead of jumping to the new height.
  const GROW = springCurve(0.34, 0.72);
  const grow = (entry) => {
    const { surface } = entry;
    const box = { width: surface.offsetWidth, height: surface.offsetHeight, top: surface.offsetTop };
    const was = entry.box;
    entry.box = box;
    if (!was || entry.kind.name !== 'composer' || calm() || !box.height || Math.abs(was.width - box.width) > 0.5) return;
    if (Math.abs(box.height - was.height) < 2) return;
    const layers = layersOf(surface);
    if (!layers.length || typeof layers[0].animate !== 'function') return;
    // From where the glass is drawn now, should it still be catching up with the last line.
    let drawn = was.height;
    if (entry.grow?.[0]?.playState === 'running') drawn = was.height * new DOMMatrixReadOnly(getComputedStyle(layers[0]).transform).d;
    cancelAll(entry.grow);
    // Growing keeps something where it was: the foot in a conversation, the middle on the
    // centred start page, or the head. When none of them stays, the card is travelling (the
    // first message carries it from the start page to its seat), and that has its own motion.
    const footMoved = Math.abs(box.top + box.height - was.top - was.height);
    const headMoved = Math.abs(box.top - was.top);
    const middleMoved = Math.abs(box.top + box.height / 2 - was.top - was.height / 2);
    const steady = Math.min(footMoved, headMoved, middleMoved);
    if (steady > 1) return;
    const origin = steady === footMoved ? '50% 100%' : steady === headMoved ? '50% 0%' : '50% 50%';
    // The origin as a style, not a keyframe, so the compositor can run it.
    for (const layer of layers) layer.style.transformOrigin = origin;
    const frames = [{ transform: `scaleY(${(drawn / box.height).toFixed(4)})` }, { transform: 'none' }];
    entry.grow = layers.map((layer) => layer.animate(frames, { duration: GROW.duration * 1000, easing: GROW.easing }));
    entry.growUntil = performance.now() + GROW.duration * 1000;
  };

  // A menu pours out of the control that opened it: its glass, and the shadow the glass now
  // carries, start as that control's shape and fill out to the menu, the axis it pours along
  // leading. Only the glass moves; the items stay put and sharp, as they always have.
  let trigger = null;
  const noteTrigger = (event) => {
    const control = event.button === 0 && event.target instanceof Element ? event.target.closest('button, [role="button"], [role="combobox"]') : null;
    trigger = control ? { at: performance.now(), box: control.getBoundingClientRect() } : null;
  };
  const BUD_LEAD = springCurve(0.24, 0.74);
  const BUD_TRAIL = springCurve(0.36, 0.8);
  const bud = (entry) => {
    if (calm() || !trigger || performance.now() - trigger.at > 600) return;
    const menu = entry.surface.getBoundingClientRect();
    const t = trigger.box;
    const gap = Math.hypot(Math.max(menu.left - t.right, t.left - menu.right, 0), Math.max(menu.top - t.bottom, t.top - menu.bottom, 0));
    const layers = layersOf(entry.surface);
    if (gap > 24 || !menu.width || !menu.height || !layers.length || typeof layers[0].animate !== 'function') return;
    trigger = null;
    // The first frame is the control's own box: from the menu's corner, shifted onto the
    // control and scaled to its size; each axis then opens on its spring.
    const sx = Math.min(1, Math.max(0.06, t.width / menu.width));
    const sy = Math.min(1, Math.max(0.06, t.height / menu.height));
    const dx = t.left - menu.left;
    const dy = t.top - menu.top;
    const vertical = menu.top >= t.bottom - 1 || menu.bottom <= t.top + 1;
    const duration = Math.max(BUD_LEAD.duration, BUD_TRAIL.duration);
    const steps = 40;
    const frames = [];
    for (let i = 0; i <= steps; i++) {
      const time = (duration * i) / steps;
      const lead = BUD_LEAD.at(time);
      const follow = BUD_TRAIL.at(time);
      const px = vertical ? follow : lead;
      const py = vertical ? lead : follow;
      frames.push({
        offset: i / steps,
        transform: i === steps ? 'none'
          : `translate(${(dx * (1 - px)).toFixed(2)}px, ${(dy * (1 - py)).toFixed(2)}px) scale(${(sx + (1 - sx) * px).toFixed(4)}, ${(sy + (1 - sy) * py).toFixed(4)})`,
      });
    }
    cancelAll(entry.bud);
    // The origin as a style, not a keyframe, so the compositor can run it.
    for (const layer of layers) layer.style.transformOrigin = '0 0';
    entry.bud = layers.map((layer) => layer.animate(frames, { duration: duration * 1000, easing: 'linear' }));
  };
  const onMove = (event) => {
    if (event.pointerType !== 'mouse') return;
    const surface = surfaceAt(event);
    if (surface) pointer = { surface, x: event.clientX, y: event.clientY };
    else if (pressed) pointer = { surface: pressed, x: event.clientX, y: event.clientY };
    else if (pointer) pointer = null;
    else return;
    wake();
  };
  const onDown = (event) => {
    if (event.button !== 0) return;
    const surface = surfaceAt(event);
    if (!surface) return;
    const { kind } = lenses.get(surface);
    if (!kind.press) return;
    if (kind.pressOn === 'surface' && event.target.closest('button, a, [role="button"], [role="menuitem"]')) return;
    pressed = surface;
    spring.surface = surface;
    pointer = { surface, x: event.clientX, y: event.clientY };
    if (!still() && options.motion() > 0) {
      spring.target = 1;
      const entry = lenses.get(surface);
      squash(entry, true);
      bloom(entry, { x: event.clientX, y: event.clientY });
    }
    wake();
  };
  const onUp = () => {
    if (!pressed) return;
    const entry = lenses.get(pressed);
    pressed = null;
    spring.target = 0;
    if (entry) { squash(entry, false); bloom(entry, null); }
    wake();
  };
  const onLeave = (event) => { if (!event.relatedTarget && !pressed) { pointer = null; wake(); } };
  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerdown', noteTrigger, { capture: true, passive: true });
  document.addEventListener('pointerdown', onDown, { passive: true });
  document.addEventListener('pointerup', onUp, { passive: true });
  document.addEventListener('pointercancel', onUp, { passive: true });
  document.addEventListener('pointerout', onLeave, { passive: true });
  window.addEventListener('blur', onUp);
  scan();
  return {
    refresh() {
      for (const [surface, entry] of lenses) build(surface, entry);
    },
    dispose() {
      observer.disconnect();
      theme.disconnect();
      cancelAnimationFrame(pending);
      added.clear();
      repair.clear();
      cancelAnimationFrame(frame);
      resize.disconnect();
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerdown', noteTrigger, { capture: true });
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      document.removeEventListener('pointerout', onLeave);
      window.removeEventListener('blur', onUp);
      for (const surface of [...lenses.keys()]) detach(surface);
      svg.remove();
      for (const cached of maps.values()) URL.revokeObjectURL(cached.sheen);
      maps.clear();
    },
  };
}
