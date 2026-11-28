/* ── color ─────────────────────────────────────────────────────────────── */
export const COLOR_CSS = String.raw`
html body {
  --glass-wash-1: rgba(0, 122, 255, .05);
  --glass-wash-2: rgba(175, 82, 222, .04);
  --glass-wash-3: rgba(90, 200, 250, .06);
  background-image:
    radial-gradient(900px 640px at 10% 6%, var(--glass-wash-1), transparent 70%),
    radial-gradient(1100px 760px at 94% 14%, var(--glass-wash-2), transparent 72%),
    radial-gradient(1000px 800px at 62% 108%, var(--glass-wash-3), transparent 70%) !important;
  background-attachment: fixed;
}
html body[data-ds-dark-theme] {
  --glass-wash-1: rgba(10, 132, 255, .09);
  --glass-wash-2: rgba(191, 90, 242, .07);
  --glass-wash-3: rgba(100, 210, 255, .06);
}
html[data-lg-backdrop="vivid"] body {
  --glass-wash-1: rgba(0, 122, 255, .20);
  --glass-wash-2: rgba(175, 82, 222, .16);
  --glass-wash-3: rgba(90, 200, 250, .22);
}
html[data-lg-backdrop="vivid"] body[data-ds-dark-theme] {
  --glass-wash-1: rgba(10, 132, 255, .28);
  --glass-wash-2: rgba(191, 90, 242, .22);
  --glass-wash-3: rgba(100, 210, 255, .18);
}
html[data-lg-backdrop="plain"] body { background-image: none !important; }
body ::selection {
  background-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 26%, transparent);
}
body [data-chat-flow] a {
  color: var(--dsw-alias-link);
  text-decoration: none;
}
body [data-chat-flow] a:hover,
body [data-chat-flow] a:focus-visible {
  text-decoration: underline;
  text-underline-offset: 3px;
}
/* Blue is for actions, links and selection. Labels and notices stay neutral. */
html body [class*='_tag'][data-tone='info'],
html body [class*='_previewBadge'] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
}
html body [data-slot='sidebar.settings'] button[class*='_indicator'] {
  border-color: var(--dsw-alias-border-l2);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
}
@media (prefers-reduced-transparency: reduce) {
  html body { background-image: none !important; }
}
`;
