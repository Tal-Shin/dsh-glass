/**
 * koi-pond — Client half.
 *
 * The ASCII koi pond as a stand-alone, removable layer. Derived from
 * @cngtn/dsh-cngtn-pond 1.5.1 (MIT, github.com/cngtn/dsh-cngtn-pond): the world,
 * shape, renderer and engine modules are unchanged but for the splash and nudge the Glass
 * theme's send animation and typing ask for. Generated from that package;
 * its token layer and shell stylesheet were left out because the look of the
 * shell now belongs to the active theme.
 *
 * Everything is registered inside `ctx.effect`, so disabling this bundle removes
 * the canvas, stops the engine and drops the stylesheet. Any theme works as long
 * as it keeps the shell frame above z-index 0 and leaves its panels translucent.
 */
window.__ModuleLoader__.load({
  id: '@tal-shin/dsh-koi-pond',
  factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;

// The theme sets no font family, so no webfont is inlined.


/**
 * The simulation and the rasteriser, with no DOM access. Wrapped in a function so
 * the pond worker can be started from this exact source (see WorkerPond).
 */
//@group pondLibrary
/* ── world ─────────────────────────────────────────────────────────────── */
//@module ./world.js isolate

/* ── shape ─────────────────────────────────────────────────────────────── */
//@module ./shape.js isolate

/* ── renderer ─────────────────────────────────────────────────────────────── */
//@module ./renderer.js isolate
//@end-group

/* ── engine ─────────────────────────────────────────────────────────────── */
//@module ./engine.js isolate

//@module ./worker.js
//@module ./surface.js
//@module ./styles.js
//@module ./settings.js
//@module ./mount.js
//@module ./panel.js
//@module ./config-form.js
//@module ./index.js

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  },
});
