/* ── glass ─────────────────────────────────────────────────────────────────
   Three weights of one material, so nothing stacks glass on glass:
     sheet / panel  the resting cards, real blur;
     thick          surfaces that float over everything, real blur, a floor on opacity
                    so text stays readable whatever is behind them;
     thin           cards inside those, a translucent fill and no blur of their own;
     composer       a light fill with a directional rim and refraction, and a blur
                    kept high enough to dissolve the text passing behind it: less
                    only smudges black text into smears under what you type. Its blur is
                    the card's own, so the blurred area is always exactly the card; a
                    separate layer behind it smeared the sheet's edge and cut text. */
export const GLASS_CSS = String.raw`
body {
  --lg-sheet: rgb(250 250 252 / var(--lg-alpha, .56));
  --lg-panel: rgb(250 250 252 / calc(var(--lg-alpha, .56) - .04));
  --lg-composer: rgb(255 255 255 / calc(var(--lg-alpha, .56) * .4 + .06));
  --lg-thick: rgb(250 250 252 / max(.6, calc(var(--lg-alpha, .56) + .2)));
  --lg-thin: rgb(255 255 255 / calc(var(--lg-alpha, .56) * .62));
  --lg-wash: rgb(255 255 255 / calc(var(--lg-alpha, .56) * .3));
  --glass-base-solid: var(--dsw-alias-bg-base);
  --lg-rim: rgb(255 255 255 / calc(.88 * var(--lg-k, 1)));
  --lg-edge: rgb(0 0 0 / calc(.04 + .06 * var(--lg-k, 1)));
  --lg-glint: rgb(255 255 255 / calc(.22 * var(--lg-k, 1)));
  --lg-glint-idle: rgb(255 255 255 / calc(.12 * var(--lg-k, 1)));
  --lg-refraction: blur(var(--lg-blur, 18px)) saturate(calc(1 + .4 * var(--lg-k, 1)));
  --lg-composer-tone: saturate(calc(1 + .4 * var(--lg-k, 1))) brightness(1.05);
  --lg-composer-filter: blur(clamp(14px, var(--lg-blur, 18px), 22px)) var(--lg-composer-tone);
  --lg-sheen-gain: calc(.9 * var(--lg-k, 1));
  --lg-sheen-back: .3;
  /* Light gathering where a finger presses the glass. White does not show on white glass, so on
     light it takes the accent's tint, the same light that marks focus on the rim. */
  --lg-bloom: color-mix(in srgb, var(--dsw-alias-state-business-primary) 16%, rgb(255 255 255 / .9));
  --lg-control-fill: rgb(255 255 255 / calc(var(--lg-alpha, .56) * .35 + .08));
  --lg-menu-fill: rgb(250 250 252 / max(.5, calc(var(--lg-alpha, .56) * .5 + .2)));
  --lg-rim-dim: rgb(255 255 255 / calc(.34 * var(--lg-k, 1)));
  --lg-rim-glow: rgb(255 255 255 / calc(.16 * var(--lg-k, 1)));
  --lg-rim-shade: rgb(0 0 0 / calc(.07 * var(--lg-k, 1)));
  /* White light does not show on a white page, so the far side also falls into shade. */
  --lg-rim-shadow:
    inset 1.5px 1.5px 0 -.5px var(--lg-rim),
    inset -1.5px -1.5px 0 -.5px var(--lg-rim-dim),
    inset -5px -5px 6px -5px var(--lg-rim-shade),
    inset 0 0 14px var(--lg-rim-glow);
  --lg-panel-fill: linear-gradient(145deg, var(--lg-glint-idle), transparent 42%), var(--lg-panel);
  --lg-panel-shadow: var(--lg-rim-shadow), var(--glass-shadow-rest, 0 0 #0000);
  /* The sheet holds the reading, so it is the steadiest surface: no sheen. */
  --lg-sheet-fill: var(--lg-sheet);
  --lg-sheet-shadow: var(--lg-rim-shadow), var(--glass-shadow-rest, 0 0 #0000);
  --lg-composer-shadow: 0 4px 12px -6px rgb(0 0 0 / calc(.10 * var(--lg-k, 1))), var(--glass-shadow-raised, 0 0 #0000);
  --lg-float-shadow: var(--lg-rim-shadow), var(--dsw-elevation-prominent, 0 12px 32px -14px rgb(0 0 0 / .2));

  --dsw-menu-surface-fill: var(--lg-thick) !important;
  --dsw-specific-menu: var(--lg-thick) !important;
  --dsw-menu-backdrop-filter: var(--lg-refraction) !important;
  --dsw-alias-settings-card-fill: var(--lg-thin) !important;
  --dsw-alias-onboarding-card-fill: var(--lg-thin) !important;
  --dsw-alias-bg-module-platform: rgb(118 118 128 / .10) !important;
  --dsw-alias-markdown-tag: rgb(118 118 128 / .14) !important;
  --dsw-alias-interactive-bg-hover-solid: rgb(118 118 128 / .14) !important;
  --dsw-alias-button-elevated-fill: rgb(255 255 255 / calc(var(--lg-alpha, .56) * .9)) !important;
  --dsw-alias-button-floating-fill: rgb(255 255 255 / max(.72, calc(var(--lg-alpha, .56) + .16))) !important;
  --dsw-alias-tooltip-bg: rgb(29 29 31 / .82) !important;
  --dsw-alias-toast-bg: rgb(29 29 31 / .82) !important;
}
body[data-ds-dark-theme] {
  --lg-sheet: rgb(28 28 30 / calc(var(--lg-alpha, .56) + .04));
  --lg-panel: rgb(34 34 36 / calc(var(--lg-alpha, .56) + .02));
  --lg-composer: rgb(44 44 46 / calc(var(--lg-alpha, .56) * .4 + .26));
  --lg-thick: rgb(36 36 38 / max(.66, calc(var(--lg-alpha, .56) + .2)));
  --lg-thin: rgb(255 255 255 / calc(.02 + var(--lg-alpha, .56) * .07));
  --lg-wash: rgb(255 255 255 / .03);
  --lg-rim: rgb(255 255 255 / calc(.20 * var(--lg-k, 1)));
  --lg-edge: rgb(255 255 255 / calc(.05 + .06 * var(--lg-k, 1)));
  --lg-glint: rgb(255 255 255 / calc(.10 * var(--lg-k, 1)));
  --lg-glint-idle: rgb(255 255 255 / calc(.025 * var(--lg-k, 1)));
  --lg-rim-dim: rgb(255 255 255 / calc(.09 * var(--lg-k, 1)));
  --lg-rim-glow: rgb(255 255 255 / calc(.04 * var(--lg-k, 1)));
  --lg-rim-shade: rgb(0 0 0 / calc(.20 * var(--lg-k, 1)));
  --lg-refraction: blur(var(--lg-blur, 18px)) saturate(calc(1 + .25 * var(--lg-k, 1)));
  --lg-composer-tone: saturate(calc(1 + .25 * var(--lg-k, 1))) brightness(1.1);
  --lg-composer-filter: blur(clamp(20px, var(--lg-blur, 18px), 28px)) var(--lg-composer-tone);
  --lg-sheen-gain: calc(.5 * var(--lg-k, 1));
  --lg-sheen-back: .25;
  --lg-bloom: rgb(255 255 255 / .34);
  --lg-control-fill: rgb(58 58 60 / calc(var(--lg-alpha, .56) * .35 + .14));
  --lg-menu-fill: rgb(36 36 38 / max(.55, calc(var(--lg-alpha, .56) * .5 + .24)));
  --dsw-alias-bg-module-platform: rgb(120 120 128 / .16) !important;
  --dsw-alias-markdown-tag: rgb(120 120 128 / .24) !important;
  --dsw-alias-interactive-bg-hover-solid: rgb(120 120 128 / .24) !important;
  --dsw-alias-button-elevated-fill: rgb(255 255 255 / calc(.04 + var(--lg-alpha, .56) * .1)) !important;
  --dsw-alias-button-floating-fill: rgb(58 58 60 / max(.76, calc(var(--lg-alpha, .56) + .2))) !important;
  --dsw-alias-tooltip-bg: rgb(58 58 60 / .84) !important;
  --dsw-alias-toast-bg: rgb(58 58 60 / .84) !important;
}

/* Inside the panels the shell's solid surfaces clear, so every page sits on the glass
   without each one being listed: file tree, file viewer, trajectory, timeline. Scoped to
   the panels because dialogs and menus portal to the body and must keep their fill. These
   surfaces nest, hence the lighter wash. Base goes fully clear: containers fill with it. */
html body :is([data-slot="main"], [data-rightbar-col]) {
  --dsw-alias-bg-base: transparent;
  --dsw-alias-bg-layer-1: var(--lg-wash);
  --dsw-alias-bg-layer-2: var(--lg-wash);
  --dsw-specific-input-major: var(--lg-thick);
}
/* Things that sit on the panels but paint with the base colour themselves. */
html body .dtr-chip {
  --dsw-alias-bg-base: var(--glass-base-solid);
}
/* Where the shell uses the base colour as a foreground: a list marker up to DSH 0.2.2-rc.1,
   the stats page's failure pill from rc.5 on. */
html body [class*='_7rgC5q_item']::after,
html body [class*='_failPill'] {
  color: var(--glass-base-solid);
}
/* Full-page overlays replace the panels rather than sit on them, so they stay solid. */
html body :is(.MKE-pW_overlay, .kBGKfW_onboardingOverlay) {
  background: var(--glass-base-solid);
}
/* Nothing covers the gap below the card: text passing through it stays sharp, as content does
   under the system's own floating bars. A blurred strip there read as a second layer of glass
   outside the first. */

/* Declared here, not on body: the highlight follows --lg-x set on this element. */
html body [data-composer-card] {
  --lg-composer-fill:
    radial-gradient(320px circle at var(--lg-x, 50%) var(--lg-y, 0px), var(--lg-glint), transparent 70%),
    linear-gradient(155deg, var(--lg-glint-idle), transparent 48%),
    var(--lg-composer);
}
/* Liquid glass on the control layer: the composer, the view tabs, the toolbar capsule and
   menus (SURFACES). The lens filter does its own blur: heavy in the middle so text behind still
   dissolves, easing off smoothly towards the rim so what the rim bends can be seen, without a
   seam between a clear rim and a frosted middle. Where it can, the rim pulls in
   what lies just past the edge, so the glass is its own layer reaching past the edge by
   --lg-lens-reach, and the filter trims its output to the outline; outside it the output is
   clear and the page shows through untouched. Clipping the layer would not do: clip-path cuts a
   backdrop filter to the clip's bounding box, leaving square corners, and a rounded clip around
   the layer cut it off from its backdrop in testing, so it rendered nothing.
   Refraction and sheen are drawn from one shape (mountLens), so the uniform white rims and the
   flat diagonal sheen give way to light that depends on which way each part of the rim faces. */
/* No even glow inside the rim: a ring of light all the way round reads as the edge of a second,
   smaller pane. The sheen lights the rim where it faces the light. */
/* One piece of glass. The filter reads everything painted before it, and a surface paints its own
   border and shadow before its children: blurred and bent, they came back inside the rim as a
   grey band, a second pane under the first (2026-11-08, along the composer's foot: 231-236
   against 255, and 255 to the edge once they were gone). So a lens surface keeps only the room
   its border takes, and its glass layer's tint, painted after the filter, draws the edge
   (--lg-surface-edge, --lg-surface-edge-width) and the shadow (--lg-surface-shadow). A rim shade
   of even width did the same on its own, so there is none: the sheen shades the rim by the way
   each part of it faces. The shell's tokens (--lg-float-shadow, --lg-composer-shadow) were
   resolved on body with the old rim in them, which is why each surface names its shadow here. */
html[data-lg-refraction="lens"] body [data-lg-lens] {
  --lg-rim-shadow: 0 0 #0000;
  --lg-surface-fill: var(--lg-control-fill);
}
@media not (forced-colors: active) {
  html[data-lg-refraction="lens"] body [data-lg-lens][data-lg-surface] {
    border-color: transparent !important;
    box-shadow: none !important;
  }
}
html[data-lg-refraction="lens"] body [data-lg-lens][data-lg-surface='composer'] {
  --lg-composer-fill:
    radial-gradient(320px circle at var(--lg-x, 50%) var(--lg-y, 0px), var(--lg-glint), transparent 70%),
    var(--lg-composer);
  --lg-surface-fill: var(--lg-composer-fill);
  --lg-surface-edge: var(--lg-edge, var(--dsw-alias-border-l2));
  --lg-surface-edge-width: 1px;
  --lg-surface-shadow: var(--lg-composer-shadow, var(--dsw-shadow-lv2));
}
/* With the lens the pointer's glint is its own composited element in the sheen (below), moved by
   a transform. Painted into this fill, every pointer move repainted the tint with its shadow:
   143 fps on the 240 Hz display, against 228 for the moved glint (2026-11-08). */
html[data-lg-refraction="lens"] body [data-lg-surface='composer'] > [data-lg-glass] {
  --lg-surface-fill: var(--lg-composer);
}
html body [data-lg-sheen] > s { display: none; }
html[data-lg-refraction="lens"] body [data-lg-surface='composer'] > [data-lg-sheen] > s {
  display: block;
  position: absolute;
  left: 50%;
  top: 0;
  width: 640px;
  height: 640px;
  translate: -50% -50%;
  background: radial-gradient(closest-side, var(--lg-glint), transparent 70%);
  will-change: transform;
  pointer-events: none;
}
/* The composer's glass reaches 9px past the card into a 10px gap, and a press widens the card
   a little: past the seat's edge that would count as overflow, the conversation would grow a
   horizontal scrollbar and everything would lift 6px. What lies past the seat is the clear part
   of the glass, so clipping it sideways changes nothing visible. clip, not hidden: only the
   horizontal axis is cut, and the seat does not become a scroll container. */
html[data-lg-refraction="lens"] body [data-composer-seat] {
  overflow-x: clip;
}
html[data-lg-refraction="lens"] body [data-composer-card][data-lg-lens]::before {
  background: none;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  box-shadow: none;
}
html[data-lg-refraction="lens"] body [data-lg-lens][data-lg-surface='tabs'] {
  background: transparent !important;
  /* A grey track, so the white thumb on it reads at a glance. */
  --lg-surface-fill: linear-gradient(color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent), color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent)), var(--lg-control-fill);
  --lg-surface-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
}
/* The toolbar's buttons share one capsule, as on the system's own toolbars. */
html[data-lg-refraction="lens"] body [data-lg-lens][data-lg-surface='toolbar'] {
  position: relative;
  border-radius: 999px;
  corner-shape: round;
  padding-inline: 3px;
  --lg-surface-edge: var(--lg-edge);
  --lg-surface-edge-width: .5px;
  --lg-surface-shadow: 0 1px 3px rgb(0 0 0 / calc(.05 * var(--lg-k, 1)));
}
/* Menus: the shell's own material layer gives way to the glass, thicker so items stay legible. */
html[data-lg-refraction="lens"] body [data-lg-lens][data-lg-surface='menu'] {
  --lg-surface-fill: var(--lg-menu-fill);
  --lg-surface-edge: var(--lg-edge);
  --lg-surface-edge-width: 1px;
  --lg-surface-shadow: var(--dsw-elevation-prominent, 0 12px 32px -14px rgb(0 0 0 / .2));
}
html[data-lg-refraction="lens"] body [data-lg-lens][data-lg-surface='menu'] > [class*='_material_1w4el'] {
  visibility: hidden;
}
html body :is([data-lg-glass], [data-lg-sheen]) { display: none; }
html[data-lg-refraction="lens"] body [data-lg-lens] > :is([data-lg-glass], [data-lg-sheen]) {
  display: block;
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  border-radius: var(--lg-surface-radius, 0px);
  corner-shape: var(--lg-surface-corner, round);
}
html[data-lg-refraction="lens"] body [data-lg-glass] > b {
  position: absolute;
  inset: calc(-1 * var(--lg-lens-reach, 0px));
  pointer-events: none;
  -webkit-backdrop-filter: var(--lg-lens) var(--lg-composer-tone);
  backdrop-filter: var(--lg-lens) var(--lg-composer-tone);
}
/* The tint, the edge and the shadow lie on the glass, not under it, so the filter never sees them. */
/* It reaches out over the surface's border, now transparent, and draws the edge as a real border,
   so the shadow starts outside the edge as it did on the surface; a ring in the shadow list sat on
   the shadow and darkened the foot's hairline from 213 to 147. Its corners follow the surface's
   own shape: a page-wide squircle rule gave the tint other corners than the glass under it. */
html[data-lg-refraction="lens"] body [data-lg-glass]::after {
  content: '';
  position: absolute;
  inset: calc(-1 * var(--lg-surface-edge-width, 0px));
  border: var(--lg-surface-edge-width, 0px) solid var(--lg-surface-edge, transparent);
  border-radius: calc(var(--lg-surface-radius, 0px) + var(--lg-surface-edge-width, 0px));
  corner-shape: var(--lg-surface-corner, round);
  background: var(--lg-surface-fill, var(--lg-composer));
  background-clip: padding-box;
  box-shadow: var(--lg-surface-shadow, 0 0 #0000);
  /* No transition: repainting this layer with its shadow costs about 7 ms, so a 200 ms fade of
     the edge on focus ran at 139 fps. The edge changes in one frame. */
}
@media (forced-colors: active) {
  html body :is([data-lg-glass], [data-lg-sheen]) { display: none !important; }
}
/* Four layers, one per direction the rim can face. Each is as bright as the light falling on
   that side, with a weaker share on the far side, where light leaves the glass again. */
html[data-lg-refraction="lens"] body [data-lg-lens] > [data-lg-sheen] {
  overflow: hidden;
  opacity: min(var(--lg-sheen-gain, .9), 1);
}
/* The light a press gathers: mountLens places it under the finger and plays it on the compositor.
   Inside the sheen layer, so the glass's own outline clips it. */
html[data-lg-refraction="lens"] body [data-lg-sheen] > u {
  position: absolute;
  translate: -50% -50%;
  border-radius: 50%;
  background: radial-gradient(closest-side, var(--lg-bloom), transparent);
  opacity: 0;
  pointer-events: none;
}
html[data-lg-refraction="lens"] body [data-lg-sheen] > i {
  position: absolute;
  inset: 0;
  background: var(--lg-sheen-map, none) no-repeat 0 var(--lg-row, 0) / 100% 400%;
  --lg-lx: var(--lg-light-x, -.38);
  --lg-ly: var(--lg-light-y, -.92);
}
html[data-lg-refraction="lens"] body [data-lg-sheen] > i:nth-child(1) {
  --lg-row: 0%;
  opacity: calc(var(--lg-sheen-boost, 1) * (max(var(--lg-lx), 0) + var(--lg-sheen-back) * max(-1 * var(--lg-lx), 0)));
}
html[data-lg-refraction="lens"] body [data-lg-sheen] > i:nth-child(2) {
  --lg-row: 33.3333%;
  opacity: calc(var(--lg-sheen-boost, 1) * (max(-1 * var(--lg-lx), 0) + var(--lg-sheen-back) * max(var(--lg-lx), 0)));
}
html[data-lg-refraction="lens"] body [data-lg-sheen] > i:nth-child(3) {
  --lg-row: 66.6667%;
  opacity: calc(var(--lg-sheen-boost, 1) * (max(var(--lg-ly), 0) + var(--lg-sheen-back) * max(-1 * var(--lg-ly), 0)));
}
html[data-lg-refraction="lens"] body [data-lg-sheen] > i:nth-child(4) {
  --lg-row: 100%;
  opacity: calc(var(--lg-sheen-boost, 1) * (max(-1 * var(--lg-ly), 0) + var(--lg-sheen-back) * max(var(--lg-ly), 0)));
}
/* Focus is not a ring around the glass but the light on its rim taking the accent colour: one thin
   line where the light falls, weaker on the far side, moving with the pointer as the sheen does.
   The same map as the sheen, so it can never sit somewhere the light is not. Without the lens,
   and so under Increase Contrast, the plain ring stays: it is what shows the focus there. */
html[data-lg-refraction="lens"] body [data-lg-surface='composer'] > [data-lg-sheen] > i::after {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--dsw-alias-state-business-primary);
  -webkit-mask: var(--lg-sheen-map, none) no-repeat 0 var(--lg-row, 0) / 100% 400%;
  mask: var(--lg-sheen-map, none) no-repeat 0 var(--lg-row, 0) / 100% 400%;
  opacity: 0;
  transition: opacity var(--glass-control) ease;
}
html[data-lg-refraction="lens"] body [data-lg-surface='composer']:focus-within > [data-lg-sheen] > i::after {
  opacity: 1;
}
html[data-lg-refraction="lens"] body [data-composer-card][data-lg-lens]:focus-within {
  --lg-surface-edge: color-mix(in srgb, var(--dsw-alias-state-business-primary) 20%, var(--lg-edge, var(--dsw-alias-border-l2)));
}
/* With text passing behind it the composer thickens and lifts; over empty sheet it stays clear.
   A layer of its own, so only its opacity changes, and inside the filter's element, so that
   fading it cannot cut the filter off from the page. The solid token: inside the main panel
   --dsw-alias-bg-base is transparent. */
html body [data-composer-card][data-lg-over] {
  --lg-composer-shadow: 0 8px 22px -8px rgb(0 0 0 / calc(.2 * var(--lg-k, 1))), var(--glass-shadow-raised, 0 0 #0000);
}
html[data-lg-refraction="lens"] body [data-lg-surface='composer'] > [data-lg-glass] > b::after {
  content: '';
  position: absolute;
  inset: var(--lg-lens-reach, 0px);
  border-radius: var(--lg-surface-radius, 0px);
  corner-shape: var(--lg-surface-corner, round);
  background: color-mix(in srgb, var(--glass-base-solid) 52%, transparent);
  opacity: 0;
  transition: opacity var(--glass-control) ease;
}
html[data-lg-refraction="lens"] body [data-lg-surface='composer'][data-lg-over] > [data-lg-glass] > b::after {
  opacity: 1;
}

/* Floating surfaces. Menus get their blur from the shell's own tokens above. */
html body [data-menu-material] {
  border: 1px solid var(--lg-edge);
  border-radius: var(--dsw-radius-lg, 14px);
  box-shadow: var(--lg-float-shadow) !important;
}
html body :is([data-shortcut-modal], [role='dialog'][class*='_dialog'], [class*='_float_3oazc'], [class*='_panel_denjv'], [class*='_preview_bgejw'],
  .V7pFBG_registry, .eze_pW_panel, .SNx2jG_preview, .tzG23a_earlierHistory, .bZwPEG_addressChanged, ._4EiRdG_overlay, .xeixwq_kindSlot [role='tooltip']) {
  border: 1px solid var(--lg-edge);
  background: linear-gradient(150deg, var(--lg-glint-idle), transparent 38%), var(--lg-thick) !important;
  -webkit-backdrop-filter: var(--lg-refraction);
  backdrop-filter: var(--lg-refraction);
  box-shadow: var(--lg-float-shadow) !important;
}
/* The hover card and the small notices keep their dark fill: the shell sets their text
   white in both themes. */
html body [class*='_card_bgejw'] {
  --dsw-hovercard-bg: rgb(44 44 46 / max(.68, var(--lg-alpha, .56)));
  -webkit-backdrop-filter: var(--lg-refraction);
  backdrop-filter: var(--lg-refraction);
}
html body :is([class*='_bubble_44yfq'], [class*='_toast_hr9yd']) {
  -webkit-backdrop-filter: blur(14px) saturate(160%);
  backdrop-filter: blur(14px) saturate(160%);
}
/* --dsw-alias-bg-layer-3 stays solid: the shell also uses it as a text colour, on the
   Save button and on solid tags. The two surfaces that fill with it are set here. */
html body :is([class*='_indicator_1lga9'], [class*='_indicator_1ocp1'], .Wd4N7W_controlThumb) {
  background: rgb(255 255 255 / .72);
  box-shadow: 0 1px 2px rgb(0 0 0 / .10), 0 0 0 .5px rgb(0 0 0 / .08);
}
html body[data-ds-dark-theme] :is([class*='_indicator_1lga9'], [class*='_indicator_1ocp1'], .Wd4N7W_controlThumb) {
  background: rgb(255 255 255 / .14);
  box-shadow: 0 1px 2px rgb(0 0 0 / .45), 0 0 0 .5px rgb(255 255 255 / .10);
}
html body [class*='_input_181ew'] {
  background: rgb(118 118 128 / .12);
}
/* Scroll-to-bottom floats over the transcript, so what passes under it has to blur. */
html body .V4vHZW_toBottom {
  -webkit-backdrop-filter: blur(14px) saturate(150%);
  backdrop-filter: blur(14px) saturate(150%);
}

@media (prefers-reduced-transparency: reduce) {
  body, body[data-ds-dark-theme] {
    --lg-sheet: var(--dsw-alias-bg-base);
    --lg-panel: var(--dsw-alias-bg-base);
    --lg-composer: var(--dsw-alias-bg-base);
    --lg-thick: var(--dsw-alias-bg-base);
    --lg-thin: var(--dsw-alias-bg-layer-1);
    --lg-refraction: none;
    --lg-composer-filter: none;
    --lg-glint: transparent;
    --lg-glint-idle: transparent;
    --dsw-menu-backdrop-filter: none !important;
  }
}
/* Increase Contrast keeps the sheets but makes them read: nearly solid, with an edge you can see. */
@media (prefers-contrast: more) {
  body, body[data-ds-dark-theme] {
    --lg-sheet: color-mix(in srgb, var(--dsw-alias-bg-base) 94%, transparent);
    --lg-panel: color-mix(in srgb, var(--dsw-alias-bg-base) 94%, transparent);
    --lg-composer: var(--dsw-alias-bg-base);
    --lg-composer-fill: var(--dsw-alias-bg-base);
    --lg-thick: var(--dsw-alias-bg-base);
    --lg-thin: var(--dsw-alias-bg-layer-1);
    --lg-edge: color-mix(in srgb, var(--dsw-alias-label-primary) 60%, transparent);
    --lg-glint: transparent;
    --lg-glint-idle: transparent;
  }
}
@media (prefers-reduced-motion: reduce) {
  html body [data-composer-card] { --lg-composer-fill: var(--lg-composer); }
}
@media print {
  body, body[data-ds-dark-theme] { --lg-refraction: none; --lg-composer-filter: none; }
}
`;
