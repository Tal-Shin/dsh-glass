/** The canvas and the engine behind the shell, and the pond's stylesheet. */
import { PondEngine } from './engine.js';
import { WorkerPond, createPondEngine } from './surface.js';
import { buildStyles } from './styles.js';
import { ID, diag } from './settings.js';

/** The live engine, so the panel and the console API can retune it in place. */
export let activeEngine = null;

/**
 * Mount the pond behind the shell.
 *
 * The canvas is the body's first child and carries `z-index: -1`. That places it
 * above the body's own background (which is the paper) and below every in-flow
 * descendant, so the shell's panels paint over the water and only the regions
 * the stylesheet made transparent let it show. Appending it last would put it on
 * top of the sidebar instead — a positioned element at `z-index: 0` beats static
 * content.
 */
export function mountPond(settings) {
  try {
    if (typeof document === 'undefined' || document.body === null) return () => {};

    // One canvas per document, even across a hot reload of this plugin.
    const stale = document.querySelector('#cngtn-pond-canvas');
    if (stale !== null) stale.remove();

    const makeCanvas = () => {
      const element = document.createElement('canvas');
      element.id = 'cngtn-pond-canvas';
      element.setAttribute('aria-hidden', 'true');
      // The canvas never takes input, so a click anywhere still reaches the
      // control under it.
      element.style.pointerEvents = 'none';
      document.body.insertBefore(element, document.body.firstChild);
      return element;
    };
    let canvas = makeCanvas();
    let engine = null;
    const options = {
      // The shell has less open water than a full-screen page: fewer fish, and
      // a cap on the grid so a very large window stays cheap.
      budget: 0.7,
      maxCells: 26000,
      fish: settings.fish,
      young: settings.young,
      palette: settings.palette,
    };
    // A worker can fail after it has taken the canvas, which cannot be handed back, so the
    // main-thread engine starts on a new one with whatever the school is now.
    const fallBack = () => {
      const current = engine.getOptions();
      engine.destroy();
      canvas.remove();
      canvas = makeCanvas();
      try {
        engine = new PondEngine(canvas, { ...options, ...current });
        activeEngine = engine;
        diag.engine = 'main';
      } catch (error) {
        canvas.remove();
        activeEngine = null;
        console.error('[koi-pond] engine unavailable:', error && error.message);
      }
    };
    try {
      engine = createPondEngine(canvas, { ...options, onFail: fallBack });
      activeEngine = engine;
      diag.engine = engine instanceof WorkerPond ? 'worker' : 'main';
    } catch (error) {
      canvas.remove();
      console.error('[koi-pond] engine unavailable:', error && error.message);
      return () => {};
    }

    // The shell swaps the palette by toggling an attribute on the body, not by
    // remounting anything, so the pond follows it with an observer.
    const paletteObserver = new MutationObserver(() => engine.setTheme(engine.readIsLight()));
    paletteObserver.observe(document.body, { attributes: true, attributeFilter: ['data-ds-dark-theme'] });

    return () => {
      paletteObserver.disconnect();
      engine.destroy();
      canvas.remove();
      if (activeEngine === engine) activeEngine = null;
    };
  } catch (error) {
    console.error('[koi-pond] mount failed:', error && (error.stack || error.message));
    return () => {};
  }
}

/** Insert the stylesheet once; the returned disposer removes it. */
export function injectStyles() {
  try {
    if (typeof document === 'undefined' || document.head === null) return () => {};
    const tagId = ID + '/styles';
    const existing = document.querySelector('style[data-plugin-css="' + tagId + '"]');
    if (existing !== null) return () => existing.remove();
    const tag = document.createElement('style');
    tag.dataset.plugin = ID;
    tag.dataset.pluginCss = tagId;
    tag.textContent = buildStyles();
    document.head.appendChild(tag);
    return () => tag.remove();
  } catch (error) {
    console.error('[koi-pond] styles failed:', error && (error.stack || error.message));
    return () => {};
  }
}
