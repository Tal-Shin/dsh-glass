/* ── shape: corners, every shadow, type ────────────────────────────────────
   The ladder hangs off one radius, so the slider moves all of it. !important on a
   custom property wins whichever order the shell's token layer loads in. */
export const SHAPE_CSS = String.raw`
html, body {
  --dsw-radius-xs: round(calc(var(--lg-radius, 22px) * .27), 1px) !important;
  --dsw-radius-sm: round(calc(var(--lg-radius, 22px) * .45), 1px) !important;
  --dsw-radius-md: round(calc(var(--lg-radius, 22px) * .55), 1px) !important;
  --dsw-radius-lg: round(calc(var(--lg-radius, 22px) * .64), 1px) !important;
  --dsw-radius-xl: round(calc(var(--lg-radius, 22px) * .82), 1px) !important;
  --dsw-radius-panel: var(--lg-radius, 22px) !important;
}

/* Concentric corners: anything sitting in a corner takes that corner's radius minus the gap
   between them, so the two curves run parallel. Written as formulas, so the slider moves
   them together; the floors stop small panel radii from squaring things off. The seat gap is
   ours. The other two are the shell's own padding, named here so each appears once. */
html body {
  --glass-panel-inset: 10px;
  --glass-menu-inset: 5px;
  /* Concentric with the circular buttons inside it: their radius, 17px, plus their inset, 9px.
     Smaller panel radii bring it down with them. It no longer follows the sheet exactly, but
     the corners only meet at the narrowest widths, and there the gap is 20px against 16px. */
  --glass-composer-radius: clamp(12px, calc(var(--dsw-radius-panel, 22px) - 6px), 26px);
}
html body [data-composer-card] {
  border-radius: var(--glass-composer-radius);
}
html body [data-composer-card]::before {
  border-radius: calc(var(--glass-composer-radius) - 1px);
}
/* Large surfaces keep the continuous corner; controls take true round ends. At half the height a
   superellipse reads as a soft square, so a capsule or a circle has to be round. On a small
   rounded control the difference cannot be seen, which is why this can go by role. Exact class
   names only for the few that are not buttons: this runs on every element of the trajectory. */
html body :is(button:not([role='menuitem'], [role='treeitem'], .wb-row), [role='button'], [role='tab'], [role='tablist'], [role='switch'],
  .Wd4N7W_search, .xeixwq_kindTag, .xeixwq_event, .mOxcpG_split, ._indicator_1lga9_11, ._tabs_1lga9_1, ._6qcDqa_linkButton) {
  corner-shape: round;
}
html body .wtg9ga_newSession {
  border-radius: 999px;
}
/* Capsules, Apple's shape for standout actions: at equal width and height, a circle. Both are the
   same size, so they sit on one line and share the card's corner centre. */
html body [data-composer-card] :is(button[class*='_primary'], [class*='GRgSLq_add']) {
  width: 34px;
  min-width: 34px;
  height: 34px;
  border-radius: 50%;
  corner-shape: round;
}
/* The shell lifts the send button 2px off the row; the add button has to sit on the same line. */
html body [data-composer-card] [class*='GRgSLq_add'] {
  transform: translateY(-2px);
}
html body :is(._5Qcc8a_trigger, [data-rightbar-col] [class*='_tab_3oazc']) {
  border-radius: calc(var(--dsw-radius-panel, 22px) - var(--glass-panel-inset));
}
html body [data-menu-material] [class*='_item_1p5el'] {
  border-radius: calc(var(--dsw-radius-lg, 14px) - var(--glass-menu-inset));
}

/* Light comes from above: a hairline edge, then a wide falloff that never reads as a
   drop shadow on its own. Panels that are always there sit close to the water. */
body {
  --dsw-shadow-lv1: 0 0 0 .5px rgba(0,0,0,.05), 0 1px 2px rgba(0,0,0,.05) !important;
  --dsw-shadow-lv2: 0 0 0 .5px rgba(0,0,0,.06), 0 4px 12px -6px rgba(0,0,0,.16), 0 16px 32px -24px rgba(0,0,0,.28) !important;
  --dsw-shadow-lv3: 0 0 0 .5px rgba(0,0,0,.07), 0 8px 20px -10px rgba(0,0,0,.18), 0 32px 64px -32px rgba(0,0,0,.32) !important;
  --glass-shadow-rest:
    0 1px 2px rgb(0 0 0 / calc(.04 * var(--lg-k, 1))),
    0 10px 24px -18px rgb(0 0 0 / calc(.14 * var(--lg-k, 1)));
  --glass-shadow-raised:
    0 2px 4px -2px rgb(0 0 0 / calc(.08 * var(--lg-k, 1))),
    0 8px 20px -12px rgb(0 0 0 / calc(.15 * var(--lg-k, 1))),
    0 26px 50px -28px rgb(0 0 0 / calc(.24 * var(--lg-k, 1)));
}
body[data-ds-dark-theme] {
  --dsw-shadow-lv1: 0 0 0 .5px rgba(0,0,0,.45), 0 1px 2px rgba(0,0,0,.50) !important;
  --dsw-shadow-lv2: 0 0 0 .5px rgba(0,0,0,.50), 0 4px 12px -6px rgba(0,0,0,.55), 0 16px 32px -24px rgba(0,0,0,.60) !important;
  --dsw-shadow-lv3: 0 0 0 .5px rgba(0,0,0,.55), 0 8px 20px -10px rgba(0,0,0,.60), 0 32px 64px -32px rgba(0,0,0,.70) !important;
  --glass-shadow-rest:
    0 1px 2px rgb(0 0 0 / calc(.18 * var(--lg-k, 1))),
    0 10px 24px -18px rgb(0 0 0 / calc(.40 * var(--lg-k, 1)));
  --glass-shadow-raised:
    0 2px 4px -2px rgb(0 0 0 / calc(.25 * var(--lg-k, 1))),
    0 8px 20px -12px rgb(0 0 0 / calc(.45 * var(--lg-k, 1))),
    0 26px 50px -28px rgb(0 0 0 / calc(.65 * var(--lg-k, 1)));
}

/* Inter is the closest free match to SF Pro when installed; Noto Sans SC is the closest
   match to PingFang on Windows. A font chosen in Settings still wins. */
body {
  --dsw-font-family: var(--dsh-font-family-text, -glass-system), BlinkMacSystemFont, "Inter", "Segoe UI Variable Text", "Segoe UI", "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif !important;
}
/* Headings drop to semibold. Sizes stay with Settings > Appearance, so the text, code
   and terminal size controls keep working. */
html body [data-chat-turn] :is(h1, h2, h3, h4) {
  font-weight: 600;
}
`;
