/* ── styles ─────────────────────────────────────────────────────────────── */
/**
 * Only what the canvas itself needs. The transparent shell, glass panels and
 * palette belong to the active theme; this bundle must stay removable.
 *
 * The body is an isolated stacking context, so the canvas sits at z-index 0 and
 * the theme lifts the shell frame to z-index 1. The top mask fades the water out
 * under the window caption so glyphs never collide with the menu labels.
 */
export function buildStyles() {
  return `
#cngtn-pond-canvas {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  pointer-events: none;
  display: block;
  -webkit-mask-image: linear-gradient(to bottom, transparent 0, transparent 34px, #000 76px);
  mask-image: linear-gradient(to bottom, transparent 0, transparent 34px, #000 76px);
}
@media (prefers-reduced-transparency: reduce), (forced-colors: active), print {
  #cngtn-pond-canvas { display: none; }
}
`;
}
