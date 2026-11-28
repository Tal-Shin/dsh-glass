/* ── worker ─────────────────────────────────────────────────────────────── */
/**
 * The pond drawn off the main thread.
 *
 * Rasterising the school costs about 5 ms a frame. On a 240 Hz display a frame
 * is 4.2 ms, so on the main thread every paint pushed scrolling and typing past
 * its deadline. Here the world and the renderer live in a dedicated worker that
 * draws into an OffscreenCanvas; the main thread only measures the content boxes
 * every 250 ms and forwards input, which is what needs the DOM.
 *
 * `workerMain` runs inside the worker, so it must not touch anything outside
 * its own body: it receives the library and talks only through messages.
 */
export function workerMain(lib) {
  const { World, KoiRenderer } = lib;
  // Same pacing as the main-thread engine: see SCROLL_PAINT_MS and paintDue there.
  const STEP = 1 / 60;
  const SCROLL_PAINT_MS = 1000 / 24;
  const paintDue = (elapsed, frameGap, interval) => elapsed + frameGap / 2 >= interval && elapsed > 1000 / 120 - 1;
  const tick = typeof self.requestAnimationFrame === 'function'
    ? (fn) => self.requestAnimationFrame(fn)
    : (fn) => setTimeout(() => fn(performance.now()), 8);
  let world = null;
  let renderer = null;
  let mode = 'off';
  let scheduled = false;
  let last = 0;
  let lastFrame = 0;
  let scrollingUntil = 0;
  let lastPointer = 0;
  let reported = '';
  let faults = 0;

  const report = (force) => {
    if (!world) return;
    const koi = world.koi.map((k) => ({ id: k.id, variety: k.variety, accent: k.accent }));
    const message = { type: 'stats', koi, options: world.getOptions() };
    const key = JSON.stringify(message);
    if (!force && key === reported) return;
    reported = key;
    self.postMessage(message);
  };
  const still = () => {
    if (world.time < 4) for (let i = 0; i < 240; i++) world.step(STEP);
    renderer.render(world, STEP);
    report(false);
  };
  const frame = (now) => {
    scheduled = false;
    if (mode !== 'run' || !world) return;
    try {
      const gap = now - lastFrame;
      lastFrame = now;
      const interval = now < scrollingUntil ? SCROLL_PAINT_MS : 1000 / world.paintRate();
      const elapsed = now - last;
      if (paintDue(elapsed, gap, interval)) {
        const dt = Math.min(0.1, Math.max(0, elapsed / 1000));
        last = now;
        world.advance(dt);
        renderer.render(world, dt);
      }
      faults = 0;
    } catch (error) {
      faults += 1;
      if (faults === 1) self.postMessage({ type: 'error', message: String(error && (error.stack || error.message)) });
      if (faults > 240) return;
    }
    scheduled = true;
    tick(frame);
  };
  const start = () => {
    if (scheduled) return;
    scheduled = true;
    last = lastFrame = performance.now();
    tick(frame);
  };
  setInterval(() => report(false), 500);

  self.onmessage = (event) => {
    const m = event.data;
    try {
      switch (m.type) {
        case 'init':
          world = new World(m.options);
          renderer = new KoiRenderer(m.canvas, { maxCells: m.maxCells, isLight: m.isLight });
          renderer.setTheme(m.isLight);
          self.postMessage({ type: 'ready' });
          report(true);
          break;
        case 'resize':
          renderer.resize(m.width, m.height, m.dpr);
          world.resize(m.width, m.height);
          if (mode === 'still') still();
          report(false);
          break;
        case 'boxes':
          world.avoid = m.avoid;
          renderer.setDimBoxes(m.groups);
          if (mode === 'still') still();
          break;
        case 'theme':
          renderer.setTheme(m.isLight);
          if (mode === 'still') still();
          break;
        case 'mode':
          mode = m.mode;
          if (mode === 'run') start();
          else if (mode === 'still') still();
          else if (mode === 'clear') renderer.clear();
          break;
        case 'pointer': {
          const p = world.pointer;
          const elapsed = Math.max(1, m.t - lastPointer) / 1000;
          const speed = Math.hypot(m.x - p.x, m.y - p.y) / elapsed;
          p.speed += (Math.min(speed, 5000) - p.speed) * 0.5;
          lastPointer = m.t;
          p.x = m.x;
          p.y = m.y;
          p.active = m.active;
          break;
        }
        case 'leave':
          world.pointer.active = false;
          world.pointer.speed = 0;
          break;
        case 'feed':
          world.feed(m.x, m.y);
          report(false);
          break;
        case 'splash':
          world.splash(m.box);
          break;
        case 'writing':
          world.writing(m.box);
          break;
        case 'scroll':
          scrollingUntil = performance.now() + m.settle;
          break;
        case 'options':
          world.setOptions(m.next);
          if (renderer.markingCache) renderer.markingCache.clear();
          if (mode === 'still') still();
          report(true);
          break;
      }
    } catch (error) {
      self.postMessage({ type: m.type === 'init' ? 'fatal' : 'error', message: String(error && (error.stack || error.message)) });
    }
  };
}
