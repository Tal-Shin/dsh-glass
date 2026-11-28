/* ── motion ────────────────────────────────────────────────────────────────
   A damped spring (response .3s, damping ratio .8) sampled for linear(): it settles
   with a barely visible overshoot, so controls feel quick rather than bouncy.
   --lg-motion scales every distance: 0 off, 1 standard, 1.6 lively. Presses scale less
   than that: a button that shrinks visibly reads as broken, however lively the setting.
   Three speeds: instant for hover and press, control for a control changing state, and
   the spring for surfaces and thumbs moving. */
export const MOTION_CSS = String.raw`
body {
  --glass-press: min(var(--lg-motion, 1), 1.25);
  --glass-spring: linear(0, 0.07, 0.223, 0.399, 0.565, 0.705, 0.813, 0.893, 0.947, 0.981, 1.001, 1.011, 1.015, 1.015, 1.013, 1.01, 1.008, 1.005, 1);
}

/* The boot veil waits for the start page, then lets mountEntry's whale take over from its own.
   Warm: a hair see-through, so what lies under it is really drawn before anything moves. Fully
   opaque it would be skipped, and the first frame of the fade would pay for all of it at once. */
html:is([data-lg-entry='hold'], [data-lg-entry='warm']) #dsh-boot { visibility: visible !important; display: block !important; }
html[data-lg-entry='hold'] #dsh-boot .dsh-boot-sheet { opacity: 1 !important; }
html[data-lg-entry='warm'] #dsh-boot .dsh-boot-sheet { opacity: .99 !important; transition: none; }
html[data-lg-entry='warm'] #dsh-boot { pointer-events: none; }
html[data-lg-entry='run'] #dsh-boot .dsh-boot-mark { visibility: hidden; }
html[data-lg-entry='run'] #dsh-boot .dsh-boot-ring { opacity: 0; transition: opacity 120ms ease; }
html[data-lg-entry='run'] #dsh-boot .dsh-boot-stack { transform: none; }

/* Rows answer with a fill, because scaling a wide row makes its far edge jump. */
[data-slot='sidebar'] [role='treeitem']:active,
[data-rightbar-col] button:not(:has(> svg:only-child), [aria-label]:not(:has(> span)), .wb-row, [role='tab']):active:not(:disabled) {
  background-color: var(--dsw-alias-interactive-bg-active);
}

@media (prefers-reduced-motion: no-preference) {
  /* Switches: the thumb springs across, and stretches while it is held. */
  [role='switch'] {
    transition: background-color var(--glass-control) ease;
  }
  [role='switch'] > span:only-child {
    box-shadow: 0 1px 2px rgba(0,0,0,.22), 0 0 0 .5px rgba(0,0,0,.05);
    transition: transform var(--glass-spring-duration, .36s) var(--glass-spring), width var(--glass-control) ease;
  }
  [role='switch']:active:not(:disabled) > span:only-child {
    width: 20px;
  }
  [role='switch'][aria-checked='true']:active:not(:disabled) > span:only-child {
    transform: translate(12px);
  }

  [data-conversation-tabs] > [role='tab'] {
    transition: background-color var(--glass-control) ease, color var(--glass-control) ease, box-shadow var(--glass-control) ease;
  }
  /* The thumb itself has no transition: mountDroplet moves it as a drop, on the compositor. */

  /* Small controls shrink under the pointer and spring back, harder the smaller they
     are; independent scale leaves native transforms alone. */
  [data-composer-card] button,
  [data-slot='root'] header button,
  [data-rightbar-col] button {
    transition:
      background-color var(--glass-instant) ease, color var(--glass-instant) ease, border-color var(--glass-instant) ease,
      box-shadow var(--glass-instant) ease, opacity var(--glass-instant) ease, transform var(--glass-instant) ease,
      scale .16s var(--glass-spring);
  }
  [data-composer-card] button:active:not(:disabled) {
    scale: calc(1 - .015 * var(--glass-press));
    transition-duration: var(--glass-instant);
  }
  :is([data-composer-card], [data-slot='root'] header) button[class*='_primary']:active:not(:disabled) {
    scale: calc(1 - .02 * var(--glass-press));
    transition-duration: var(--glass-instant);
  }
  /* Only small controls in the right panel shrink: icon buttons and chips. */
  [data-slot='root'] header button:not([role='tab'], [class*='_primary']):active:not(:disabled),
  [data-rightbar-col] button:is(:has(> svg:only-child), [aria-label]:not(:has(> span))):not(.wb-row, [role='tab'], [role='menuitem'], [role='treeitem']):active:not(:disabled) {
    scale: calc(1 - .03 * var(--glass-press));
    transition-duration: var(--glass-instant);
  }

  /* Surfaces arrive from slightly small and settle; scale and translate are independent
     properties, so anchored positions stay untouched. Menus must not fade here: opacity
     below 1 on the surface cuts its material off from the page until the fade ends, so
     the menu would open clear and turn white. */
  @keyframes glass-pop { from { scale: calc(1 - .015 * var(--lg-motion, 1)); } }
  @keyframes glass-sheet { from { scale: calc(1 - .015 * var(--lg-motion, 1)); translate: 0 calc(4px * var(--lg-motion, 1)); } }
  @keyframes glass-fade { from { opacity: 0; } }
  [data-menu-material]:not([data-lg-origin]) {
    animation: glass-pop var(--glass-spring-duration, .2s) var(--glass-spring);
  }
  [role='dialog']:not([data-menu-material], [data-lg-origin]) {
    animation: glass-sheet var(--glass-spring-duration, .36s) var(--glass-spring);
  }
  [class*='_overlay'] > [class*='_mask'] {
    animation: glass-fade var(--glass-control) ease;
  }
}
/* Reduced motion keeps DSH's native visibility lifecycle, without another layer of fades. */
html[data-lg-motion="off"] body :is([data-menu-material], [role='dialog'], [class*='_overlay'] > [class*='_mask']),
html[data-lg-motion="off"] body [data-menu-material] > *,
html[data-lg-motion="off"] body [data-menu-material] > [data-lg-glass] > b,
html[data-lg-motion="off"] body [data-menu-material] > [data-lg-glass]::after {
  animation: none !important;
}
`;
