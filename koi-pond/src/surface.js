/** WorkerPond, the page half of a pond drawn in a worker, and the factory that picks it or the main-thread engine. */
import { MEASURE_MS, SCROLL_SETTLE_MS, PondSurface, PondEngine } from './engine.js';
import { workerMain } from './worker.js';

/**
 * The main-thread half: the page side of PondSurface, with drawing in the worker. Options
 * are answered here at once; the fish list arrives from the worker a message later.
 */
export class WorkerPond extends PondSurface {
  constructor(canvas, options = {}) {
    const source = `(${workerMain.toString()})((${pondLibrary.toString()})());`;
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    let worker;
    try {
      worker = new Worker(url, { name: 'koi-pond' });
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
    super(canvas);
    // Nothing past this point may throw before the transfer: a transferred canvas
    // cannot be handed back to the main-thread engine. A worker that fails after it is
    // asks for a replacement canvas through onFail instead.
    this.url = url;
    this.worker = worker;
    this.world = { koi: [] };
    this.options = { fish: options.fish, young: options.young, palette: options.palette };
    this.onFail = options.onFail ?? null;
    this.ready = false;
    this.mode = '';
    this.measureTimer = 0;
    this.pointerTimer = 0;
    this.pendingPointer = null;
    this.lastScrollPost = 0;
    this.faulted = false;
    this.worker.onmessage = (event) => {
      const m = event.data;
      if (m.type === 'stats') {
        this.world.koi = m.koi;
        this.options = m.options;
      } else if (m.type === 'ready') {
        this.ready = true;
      } else if (m.type === 'fatal') {
        this.fail(m.message);
      } else if (m.type === 'error' && !this.faulted) {
        this.faulted = true;
        console.error('[koi-pond] worker frame failed:', m.message);
      }
    };
    this.worker.onerror = (event) => this.fail(event.message);

    const offscreen = canvas.transferControlToOffscreen();
    this.worker.postMessage({
      type: 'init',
      canvas: offscreen,
      options: { budget: options.budget ?? 0.7, fish: options.fish, young: options.young, palette: options.palette },
      maxCells: options.maxCells ?? 26000,
      isLight: this.readIsLight(),
    }, [offscreen]);
    this.attach();
  }

  fail(message) {
    console.error('[koi-pond] worker failed:', message);
    if (!this.ready && !this.disposed) this.onFail?.();
  }

  setTheme(isLight) {
    this.worker.postMessage({ type: 'theme', isLight });
  }

  setOptions(next = {}) {
    this.options = { ...this.options, ...next };
    this.worker.postMessage({ type: 'options', next });
    return this.options;
  }

  getOptions() {
    return this.options;
  }

  resize() {
    const rect = this.measureCanvas();
    if (rect.width < 1 || rect.height < 1) return;
    this.worker.postMessage({ type: 'resize', width: rect.width, height: rect.height, dpr: Math.min(window.devicePixelRatio || 1, 2) });
    this.measure();
  }

  schedule = () => {
    const mode = this.disposed || !this.visible || this.hidden
      ? 'off'
      : this.reducedTransparency.matches ? 'clear' : this.reducedMotion.matches ? 'still' : 'run';
    if (mode === this.mode) return;
    this.mode = mode;
    this.worker.postMessage({ type: 'mode', mode });
    clearInterval(this.measureTimer);
    this.measureTimer = mode === 'run' ? setInterval(() => this.measure(), MEASURE_MS) : 0;
    if (mode === 'run' || mode === 'still') this.measure();
  };

  measure() {
    if (this.disposed) return;
    this.worker.postMessage({ type: 'boxes', ...this.contentBoxes() });
  }

  // A 1000 Hz mouse would post a thousand messages a second; one per 8 ms is plenty.
  pointerMoved({ x, y, inside }, e) {
    this.pendingPointer = { type: 'pointer', x, y, t: e.timeStamp, active: inside && e.pointerType !== 'touch' };
    if (this.pointerTimer) return;
    this.pointerTimer = setTimeout(() => {
      this.pointerTimer = 0;
      if (this.pendingPointer && !this.disposed) this.worker.postMessage(this.pendingPointer);
      this.pendingPointer = null;
    }, 8);
  }

  feed(x, y) {
    this.worker.postMessage({ type: 'feed', x, y });
  }

  splash(box) {
    this.worker.postMessage({ type: 'splash', box });
  }

  writing(box) {
    this.worker.postMessage({ type: 'writing', box });
  }

  scrolled() {
    const now = performance.now();
    if (now - this.lastScrollPost < 50) return;
    this.lastScrollPost = now;
    this.worker.postMessage({ type: 'scroll', settle: SCROLL_SETTLE_MS });
  }

  pointerLeft() {
    this.worker.postMessage({ type: 'leave' });
  }

  destroy() {
    super.destroy();
    clearInterval(this.measureTimer);
    clearTimeout(this.pointerTimer);
    this.worker.terminate();
    URL.revokeObjectURL(this.url);
  }
}

/** Off the main thread when the browser allows it, otherwise the original engine. */
export function createPondEngine(canvas, options) {
  if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof canvas.transferControlToOffscreen === 'function') {
    try {
      return new WorkerPond(canvas, options);
    } catch (error) {
      console.warn('[koi-pond] worker unavailable, drawing on the main thread:', error && error.message);
    }
  }
  return new PondEngine(canvas, options);
}
