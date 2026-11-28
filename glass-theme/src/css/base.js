/* ── base: layout only ─────────────────────────────────────────────────────
   Three floating cards share one gutter. Fills, edges and filters come from --lg-*
   variables with solid fallbacks, so this layer never needs overriding. Filters stay
   on pseudo-elements so fixed-position shell controls keep their viewport anchor. */
export const BASE_CSS = String.raw`
/* Values more than one group reads. The gap is laid out here and subtracted from the corner in
   the shape group, so spacing and radius cannot drift apart. */
body {
  --glass-seat-gap: 16px;
  --glass-instant: .1s;
  --glass-control: .2s;
}

body [data-slot="root"] > div {
  position: relative;
  z-index: 1;
  background-color: transparent !important;
}
html[data-windows-titlebar] body [data-slot="root"] > div::before {
  background-color: transparent;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
html body {
  background-color: var(--dsw-alias-bg-base) !important;
}

/* Every layer between the window and the cards is clear. */
body [data-slot="main"],
body [data-slot="main.conversation"],
body [data-slot="main.conversation"] > div,
body [data-conversation-content],
body [data-conversation-scroll],
body [data-conversation-region="chat"],
body [data-chat-turn],
html body [data-slot="main"] > * {
  background: transparent !important;
}
body [class*='_mainPanel'],
body [data-slot="root"] > div > div:has([data-slot="main"]) {
  background-color: transparent !important;
}
html body [data-slot="root"] > div > div:nth-child(1),
html body [data-slot="sidebar"],
html body [data-slot="sidebar"] > *,
html body [data-rightbar-col],
html body [data-rightbar-col] > *,
html body [data-rightbar-col] section {
  background-color: transparent !important;
  background-image: none !important;
}
/* Nothing inside the transcript blurs: it already sits on one sheet of glass. */
html body [data-chat-turn],
html body .md-code-block,
html body [class*="_ioCard"],
html body [class*="_bubble"]:not([class*="_bubble_44yfq"]) {
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
}

/* The three cards. */
html body [data-slot="root"] > div > div:nth-child(1),
html body [data-rightbar-col],
html body [data-slot="root"] > div > div:has([data-slot="main"]) {
  position: relative;
  isolation: isolate;
}
html body [data-slot="root"] > div > div:nth-child(1)::before,
html body [data-rightbar-col]::before,
html body [data-rightbar-col] [data-sidebar-right-panel="fullscreen"][data-sidebar-right-open]::before,
html body [data-slot="root"] > div > div:has([data-slot="main"])::before {
  content: "";
  position: absolute;
  z-index: -1;
  pointer-events: none;
  box-sizing: border-box;
  border: 1px solid var(--lg-edge, var(--dsw-alias-border-l1));
  border-radius: var(--dsw-radius-panel, 22px);
  background: var(--lg-panel-fill, var(--dsw-alias-bg-layer-1));
  -webkit-backdrop-filter: var(--lg-refraction, none);
  backdrop-filter: var(--lg-refraction, none);
  box-shadow: var(--lg-panel-shadow, var(--glass-shadow-rest, 0 1px 3px rgb(0 0 0 / .08)));
}

/* Sidebar. */
html body [data-slot="root"] > div > div:nth-child(1) {
  padding: 10px 12px 12px 18px;
  overflow: visible;
  border-right: 0 !important;
}
html body [data-slot="root"] > div > div:nth-child(1)::before {
  inset: 10px 12px 12px 18px;
}
html body [data-slot="root"] > div[data-sidebar-collapsed] > div:nth-child(1) {
  padding: 0;
  overflow: visible;
}
html body [data-slot="root"] > div[data-sidebar-collapsed] [data-slot="sidebar"] > div {
  border-radius: 0;
  overflow: visible;
}
html body [data-slot="root"] > div[data-sidebar-collapsed] > div:nth-child(1)::before {
  inset: 0;
  border: 0;
  border-radius: 0;
  box-shadow: none;
  background: transparent;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
html body [data-slot="sidebar"] > div {
  width: 100% !important;
  max-width: 100%;
  box-sizing: border-box;
  border-radius: var(--dsw-radius-panel, 22px);
  overflow: hidden;
}

/* Centre: clears on the empty start page, so the water shows. */
html body [data-slot="root"] > div > div:has([data-slot="main"]) {
  box-sizing: border-box;
  padding: 10px 0 12px;
  overflow: visible;
  border-radius: 0;
}
/* No right panel beside it: collapsed, or none open in the right column after it. Asking
   the frame instead, "div:not(:has([data-sidebar-right-open])) > ...", made every inserted
   node restyle about a fifth of the page. */
html body [data-slot="root"] > div[data-rightbar-collapsed="true"] > div:has([data-slot="main"]),
html body [data-slot="root"] > div > div:has([data-slot="main"]):not(:has(~ [data-rightbar-col] [data-sidebar-right-open])) {
  padding-right: 18px;
}
html body [data-slot="root"] > div > div:has([data-slot="main"])::before {
  inset: 10px 0 12px;
  background: var(--lg-sheet-fill, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--lg-sheet-shadow, var(--glass-shadow-rest, 0 1px 3px rgb(0 0 0 / .08)));
  transition: opacity var(--glass-spring-duration, .36s) ease, visibility 0s;
}
html body [data-slot="root"] > div[data-rightbar-collapsed="true"] > div:has([data-slot="main"])::before,
html body [data-slot="root"] > div > div:has([data-slot="main"]):not(:has(~ [data-rightbar-col] [data-sidebar-right-open]))::before {
  right: 18px;
}
html body [data-slot="root"] > div > div:has([data-slot="main"]):has([data-slot^="conversation.hero"])::before {
  opacity: 0;
  visibility: hidden;
  transition: opacity var(--glass-spring-duration, .36s) ease, visibility 0s linear var(--glass-spring-duration, .36s);
}
html body [data-slot="main"] > *,
html body [data-slot="main.conversation"] > * {
  border-radius: var(--dsw-radius-panel, 22px);
}
html body [data-slot="main.conversation"] > * {
  overflow: clip;
}

/* Right panel. */
html body [data-rightbar-col]::before {
  inset: 10px 18px 12px 12px;
}
html body [data-slot="root"] > div[data-rightbar-collapsed] [data-rightbar-col]::before,
html body [data-rightbar-col]:not(:has([data-sidebar-right-open]))::before,
html body [data-slot="root"] > div[data-rightbar-fullscreen] > [data-rightbar-col]::before {
  display: none;
}
html body [data-rightbar-col] [data-sidebar-right-panel="push"][data-sidebar-right-open] {
  top: 10px;
  right: 18px;
  bottom: 12px;
  left: 12px;
  width: auto !important;
  max-width: none;
  box-sizing: border-box;
  border-radius: var(--dsw-radius-panel, 22px);
  overflow: clip;
}
html body [data-rightbar-col] [data-dockkit-pane],
html body [data-rightbar-col] [data-dockkit-content]:not([data-dockkit-float]),
html body [data-rightbar-col] [data-dockkit-empty] {
  border: 0 !important;
  border-radius: inherit !important;
  background-color: transparent !important;
}
html body [data-slot="root"] > div[data-rightbar-fullscreen] > [data-rightbar-col]:has([data-sidebar-right-open]) {
  z-index: 15;
}
html body [data-rightbar-col] [data-sidebar-right-panel="fullscreen"][data-sidebar-right-open] {
  top: 10px;
  right: 18px;
  bottom: 12px;
  left: auto;
  width: calc(100vw - var(--dsh-windows-sidebar-width, 280px) - 30px) !important;
  max-width: none !important;
  box-sizing: border-box;
  border-radius: var(--dsw-radius-panel, 22px);
  box-shadow: var(--glass-shadow-rest, 0 1px 3px rgb(0 0 0 / .08));
  overflow: clip;
  isolation: isolate;
}
html body [data-rightbar-col] [data-sidebar-right-panel="fullscreen"][data-sidebar-right-open] > * {
  width: 100%;
}
html body [data-rightbar-col] [data-sidebar-right-panel="fullscreen"][data-sidebar-right-open]::before {
  inset: 0;
}

html body ._5Qcc8a_trigger {
  line-height: 20px;
}

/* The composer is one lens: the fill sits underneath, so the card itself never becomes
   a containing block for its fixed-position children. */
html body [data-composer-card] {
  position: relative;
  isolation: isolate;
  background-color: transparent !important;
  background-image: none !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
  border: 1px solid var(--lg-edge, var(--dsw-alias-border-l2));
  border-radius: var(--dsw-radius-panel, 22px);
  box-shadow: var(--lg-composer-shadow, var(--dsw-shadow-lv2)) !important;
  transition: border-color var(--glass-control) ease, box-shadow var(--glass-control) ease;
}
html body [data-composer-card]::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  border-radius: inherit;
  background: var(--lg-composer-fill, var(--dsw-alias-bg-layer-1));
  -webkit-backdrop-filter: var(--lg-composer-filter, none);
  backdrop-filter: var(--lg-composer-filter, none);
  box-shadow: var(--lg-rim-shadow, none);
}
html body [data-composer-card]:focus-within {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 46%, var(--lg-edge, var(--dsw-alias-border-l2)));
  box-shadow:
    var(--lg-rim-shadow, 0 0 #0000),
    0 0 0 3px color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, transparent),
    var(--glass-shadow-raised, var(--dsw-shadow-lv2)) !important;
}
html body [data-composer-card] button[class*="_primary"]:disabled {
  background-color: var(--dsw-alias-button-primary-dimmed) !important;
  color: #fff;
  opacity: 1;
}
html body[data-ds-dark-theme] [data-composer-card] button[class*="_primary"]:disabled {
  color: rgb(255 255 255 / .38);
}
html body [data-composer-seat] {
  background-image: none !important;
}
/* The same gap on both sides of the card: the scrollbar already takes its width on the right. */
html body [class*='an3WzG_root'][data-phase='active'] [class*='GRgSLq_root'] {
  padding-inline: var(--glass-seat-gap) calc(var(--glass-seat-gap) - var(--dsh-scrollbar-width, 6px));
}
html body [data-conversation-composer-overlay] {
  background-color: transparent !important;
  background-image: none !important;
}
/* The trajectory toolbar sits on the sheet, with the header's side margins. Nothing scrolls
   under it, so a fill of its own would only show as a band. */
html body [data-conversation-composer-overlay] > div:first-child {
  background-color: transparent !important;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
html body .Wd4N7W_inner {
  padding-inline: 20px;
}
/* The shell leaves 2px beside the scrollbar, which stops every row short of the card. */
html body [class*='an3WzG_scrollBody'] {
  margin-right: 0;
}
html body [data-shell-bottom] {
  background-color: var(--dsw-alias-bg-base);
  border-top: 1px solid var(--dsw-alias-border-l1);
}
html body [class*='_bannerWrap'] {
  background-color: transparent;
}

/* Bars that stick while content scrolls beneath them. The shell paints them with the
   page's base colour, which shows as a square block on a rounded card. The page bar appears
   with the first pixels of scroll, because at rest nothing passes under it and any fill
   would be a band. It stays inside the card's border, so its blur leaves that edge alone, and
   the page scrolls below the border too, or content would show through the gap above the bar. */
@keyframes glass-bar-in { to { opacity: 1; } }
html body .V7pFBG_pageBody {
  border-top: 1px solid transparent;
}
html body [class*='V7pFBG_pageBar'][data-natural]::before {
  inset: 0 1px auto;
  background: var(--lg-thick, var(--dsw-alias-bg-layer-1));
  -webkit-backdrop-filter: var(--lg-refraction, none);
  backdrop-filter: var(--lg-refraction, none);
  border-radius: calc(var(--dsw-radius-panel, 22px) - 1px) calc(var(--dsw-radius-panel, 22px) - 1px) 0 0;
  opacity: 0;
  animation: glass-bar-in linear both;
  animation-timeline: scroll(nearest block);
  animation-range: 0 14px;
}
/* Class selectors, as the shell writes this one itself: inside a :has(), [class*=...] lets any
   node with a class attribute that is inserted anywhere restyle the page (15 ms a time). */
html body [class*='VJlF5q_root'][data-expanded] [data-open] [data-disclosure-header],
html body .LOmM4q_compactionRow:has(.LOmM4q_compactionBody) .LOmM4q_compactionButton {
  background: var(--lg-thick, var(--dsw-alias-bg-layer-1));
  -webkit-backdrop-filter: var(--lg-refraction, none);
  backdrop-filter: var(--lg-refraction, none);
}

/* The trajectory ledger is the one list that runs edge to edge on the card. Rows are
   thin cards on the sheet; blurring each one would stack glass and cost a layer per row. */
html body .xeixwq_split {
  background-color: transparent !important;
  background-image: none !important;
}
html body [data-trajectory-scroll] {
  box-sizing: border-box;
  /* The scrollbar takes its width from the right side, so both margins come out at 10px. */
  padding-inline: 10px calc(10px - var(--dsh-scrollbar-width, 6px));
  background-color: transparent !important;
}
html body [data-trajectory-scroll] > table {
  background-color: transparent !important;
  background-image: none !important;
  border-collapse: separate !important;
  border-spacing: 0 6px !important;
}
html body [data-trajectory-scroll] tr[data-trajectory-row-key] > td {
  background-color: var(--lg-thin, var(--dsw-alias-bg-layer-1)) !important;
  border-top: .5px solid var(--dsw-alias-border-l1);
  border-bottom: .5px solid var(--dsw-alias-border-l1);
}
html body [data-trajectory-scroll] tr[data-trajectory-row-key] > td:first-child {
  border-left: .5px solid var(--dsw-alias-border-l1);
  border-top-left-radius: var(--dsw-radius-sm, 10px);
  border-bottom-left-radius: var(--dsw-radius-sm, 10px);
}
html body [data-trajectory-scroll] tr[data-trajectory-row-key] > td:last-child {
  border-right: .5px solid var(--dsw-alias-border-l1);
  border-top-right-radius: var(--dsw-radius-sm, 10px);
  border-bottom-right-radius: var(--dsw-radius-sm, 10px);
}
html body [data-trajectory-scroll] tr[data-trajectory-row-key]:hover > td {
  background-color: var(--dsw-alias-interactive-bg-hover) !important;
}
html body [data-trajectory-scroll] tr[data-trajectory-row-key][data-selected="true"] > td {
  background-color: var(--dsw-alias-interactive-bg-active) !important;
}

/* The conversation header is one row: title, view tabs, then actions. The title row
   dissolves so its children can share the header's grid.
   No rule below may put :has() before another compound or on a bare one, such as
   "header:has(...) x", ":has(> x) > *" or "header :has(> x) > :nth-child(1)": with any of
   them in the page, every node inserted anywhere restyled the whole document, 35-53 ms a
   time with about 2,500 elements (2026-11-28, DSH 0.2.2-rc.5), which every menu open and
   every row the conversation adds paid. The header only says once, on itself, that it has
   tabs; the rules for its parts read that through a style query. */
html body header:has([data-conversation-tabs]) {
  --lg-header-tabbed: 1;
  container: glass-header / inline-size;
  position: relative;
  z-index: 2;
  grid-template-columns: auto minmax(0, 1fr) auto auto auto;
  align-items: center;
  min-height: 0;
  padding: 8px 16px 6px max(20px, var(--dsh-frame-leading-clearance, 0px));
  border-bottom: 0;
}
/* The title row is the corner's parent (ConversationSession.tsx): title cluster, utilities, corner. */
@container style(--lg-header-tabbed: 1) {
  html body header .an3WzG_titleRow {
    display: contents;
  }
  html body header .an3WzG_titleRow > :nth-child(1) {
    grid-column: 2;
    grid-row: 1;
    min-width: 0;
  }
  html body header .an3WzG_titleRow > :nth-child(2) {
    grid-column: 4;
    grid-row: 1;
    margin-left: 8px;
  }
}
html body header [data-conversation-header-corner] {
  grid-column: 5;
  grid-row: 1;
  margin: 0;
}
html body header :has(> [data-conversation-tabs]) {
  grid-column: 3;
  grid-row: 1;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  /* The shell shows floor((width - 48) / 120) tabs, assuming 120px per tab, so two
     tabs need a 288px box even though the segmented control is 142px. The box keeps
     that width and its empty part slides under the title, passing clicks through. */
  width: 288px;
  min-width: 288px;
  margin: 0 0 0 -138px;
  padding-left: 0;
  pointer-events: none;
}
/* Everything in the tab row; the tab strip is its first child. */
html body header [data-conversation-tabs],
html body header [data-conversation-tabs] ~ * {
  flex: none;
  pointer-events: auto;
}
@container glass-header (max-width: 560px) {
  html body header .an3WzG_titleRow > :nth-child(1) > :nth-child(2) {
    display: none;
  }
}
html body header [data-conversation-tabs] + * {
  height: auto;
}
html body header [data-conversation-tabs] + * > button {
  margin-top: 0;
}
/* Messages are cut at the header's edge, with no fade. A strip under the header, painted
   or blurred, reads as a band on glass and lands on the trajectory toolbar; a mask on the
   scroller would cut the transcript off from the menus floating over it. */

/* The view tabs become a segmented control. This is layout, not decoration: the header
   grid above is sized for it. The shell marks them with real ARIA roles. */
[data-conversation-tabs] {
  display: inline-flex !important;
  flex-wrap: nowrap !important;
  gap: 2px !important;
  max-width: 100%;
  min-height: 0 !important;
  padding: 3px !important;
  box-sizing: border-box;
  overflow-x: auto;
  scrollbar-width: thin;
  position: relative;
  isolation: isolate;
  anchor-scope: --glass-segment;
  border-radius: var(--dsw-radius-md, 12px);
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
}
[data-conversation-tabs] > [role='tab'] {
  flex-shrink: 0;
  box-sizing: border-box;
  /* DSH 0.2.2 widens each tab's hit area with negative margins; inside the segment
     the padding is the hit area, so the margins would only push tabs out of it. */
  margin: 0 !important;
  min-height: 28px !important;
  padding: 3px 14px !important;
  border-radius: calc(var(--dsw-radius-md, 12px) - 3px);
  color: var(--dsw-alias-label-secondary) !important;
}
[data-conversation-tabs] > [role='tab']::after { display: none !important; }
[data-conversation-tabs] > [role='tab'][aria-selected='false']:hover,
[class*='_tabs_1lga9'] > :not([class*='_indicator']):not([aria-selected='true']):not([data-active='true']):hover {
  color: var(--dsw-alias-label-primary) !important;
}
[data-conversation-tabs] > [role='tab'][aria-selected='false']:active,
[class*='_tabs_1lga9'] > :not([class*='_indicator']):not([aria-selected='true']):not([data-active='true']):active {
  background: var(--dsw-alias-interactive-bg-hover) !important;
}
[data-conversation-tabs] > [role='tab'][aria-selected='true'] {
  color: var(--dsw-alias-label-primary) !important;
}
body[data-ds-dark-theme] [data-conversation-tabs] {
  background: rgba(255,255,255,.07);
  box-shadow: inset 0 0 0 .5px rgba(255,255,255,.08);
}
/* Without anchor positioning the selected tab itself carries the thumb. Only then: with it, a
   dark rule here outranked the reset below and drew a second shape behind the thumb. */
@supports not (anchor-name: --a) {
  [data-conversation-tabs] > [role='tab'][aria-selected='true'] {
    background: #fff !important;
    box-shadow: 0 1px 2px rgb(0 0 0 / .12), 0 2px 8px -2px rgb(0 0 0 / .14), 0 0 0 .5px rgb(0 0 0 / .06) !important;
  }
  body[data-ds-dark-theme] [data-conversation-tabs] > [role='tab'][aria-selected='true'] {
    background: rgb(255 255 255 / .22) !important;
    box-shadow: 0 1px 3px rgb(0 0 0 / .5), inset 0 .5px 0 rgb(255 255 255 / .14) !important;
  }
}
/* One thumb slides between the tabs: it is anchored to whichever tab is selected, so a
   changed anchor animates its position. */
@supports (anchor-name: --a) {
  [data-conversation-tabs] > [role='tab'][aria-selected='true'] {
    anchor-name: --glass-segment;
  }
  /* Above the capsule's glass, which also sits at -1 and comes later: under it the thumb was
     blurred and tinted white until nothing showed which tab was chosen. At 0 it is still under
     the tabs, which are positioned and come after it. Raised and solid, like the system's:
     a white thumb with a shadow on a grey track. A capsule inside the capsule, so the two
     curves stay concentric. */
  [data-conversation-tabs]::before {
    content: '';
    position: absolute;
    z-index: 0;
    position-anchor: --glass-segment;
    left: anchor(left);
    top: anchor(top);
    width: anchor-size(width);
    height: anchor-size(height);
    border-radius: 999px;
    corner-shape: round;
    background: #fff;
    box-shadow: 0 1px 2px rgb(0 0 0 / .12), 0 2px 8px -2px rgb(0 0 0 / .14), 0 0 0 .5px rgb(0 0 0 / .06);
    /* mountDroplet stretches it from its start edge. */
    transform-origin: 0 50%;
  }
  body[data-ds-dark-theme] [data-conversation-tabs]::before {
    background: rgb(255 255 255 / .22);
    box-shadow: 0 1px 3px rgb(0 0 0 / .5), inset 0 .5px 0 rgb(255 255 255 / .14);
  }
}
/* Increase Contrast and forced colours: the chosen tab gets an outline, not only a fill. */
@media (prefers-contrast: more) {
  [data-conversation-tabs]::before { box-shadow: 0 0 0 1.5px var(--dsw-alias-label-primary); }
}
@media (forced-colors: active) {
  [data-conversation-tabs] > [role='tab'][aria-selected='true'] { outline: 2px solid Highlight; outline-offset: -2px; }
}

/* The model name truncates first, so the badge is never cut in half. */
[data-slot="conversation.input.model"] [data-model-id] {
  display: block;
  min-width: 0;
}
[data-slot="conversation.input.model.label"] > span {
  display: flex;
  min-width: 0;
  max-width: 100%;
}
[data-slot="conversation.input.model.label"] > span > :first-child {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
[data-slot="conversation.input.model.label"] > span > [data-tone] {
  flex: none;
}

/* Modal scrims stop at the caption strip in the shell, which leaves a bright band
   across the top of the window. Paint it full height; the drag region is separate. */
html body [class*="_overlay"] > [class*="_mask"] {
  top: 0;
}

/* Scrollbars stay out of sight until the pointer is over the scroller. */
body {
  --dsh-scrollbar-width: 6px;
  --dsh-scrollbar-thumb-border: 1px;
}
::-webkit-scrollbar-thumb {
  background-color: transparent !important;
}
:hover::-webkit-scrollbar-thumb {
  background-color: var(--dsh-scrollbar-thumb) !important;
}
::-webkit-scrollbar-thumb:hover {
  background-color: var(--dsh-scrollbar-thumb-hover) !important;
}

@media (prefers-reduced-motion: reduce) {
  html body [data-composer-card],
  html body [data-slot="root"] > div > div:has([data-slot="main"])::before { transition: none; }
}
@media (forced-colors: active) {
  html body [data-composer-card], html body [data-menu-material] { border: 1px solid CanvasText; }
  html body [data-composer-card]:focus-within { outline: 2px solid Highlight; outline-offset: 2px; }
}
@media print {
  html body [data-slot="root"] > div > div:nth-child(1)::before,
  html body [data-rightbar-col]::before,
  html body [data-composer-card]::before {
    display: none;
  }
}

/* Keyboard focus stays visible over glass, with every group off too: it is how the app is
   used without a mouse, not an effect. */
body :is(button, a, [role='tab'], [role='menuitem']):focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 3px;
}
body [role='treeitem']:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: -2px;
}

/* Settings form on the Plugins page. */
.glass-form { display: flex; flex-direction: column; gap: 22px; }
.glass-group { display: flex; flex-direction: column; gap: 12px; }
.glass-group + .glass-group { padding-top: 20px; border-top: .5px solid var(--dsw-alias-border-l2); }
.glass-group-head { display: grid; grid-template-columns: 1fr auto; align-items: center; column-gap: 12px; }
.glass-group-title { color: var(--dsw-alias-label-primary); font-size: 14px; font-weight: 600; }
.glass-group-note { grid-column: 1; color: var(--dsw-alias-label-caption); font-size: 12px; line-height: 18px; }
.glass-group-head > [role='switch'] { grid-column: 2; grid-row: 1 / span 2; }
.glass-group[data-off='true'] .glass-field { opacity: .45; }
.glass-field { display: grid; grid-template-columns: 7em 1fr 3.4em; align-items: center; gap: 12px; font-size: 13px; transition: opacity var(--glass-instant) ease; }
.glass-field > label, .glass-field > span { color: var(--dsw-alias-label-primary); }
.glass-field output { color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; text-align: right; }
.glass-field input[type='range'] { width: 100%; accent-color: var(--dsw-alias-state-business-primary); }
.glass-choices { grid-column: 2 / 4; display: inline-flex; flex-wrap: wrap; gap: 2px; justify-self: start; padding: 2px; border-radius: 999px; corner-shape: round; background: var(--dsw-alias-interactive-bg-active); }
.glass-choices button {
  padding: 3px 12px; border: 0; border-radius: 999px; background: transparent;
  color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; cursor: pointer;
}
.glass-choices button[aria-checked='true'] { background: var(--glass-base-solid, var(--dsw-alias-bg-base)); color: var(--dsw-alias-label-primary); box-shadow: 0 1px 2px rgb(0 0 0 / .12); }
.glass-hint { grid-column: 2 / 4; color: var(--dsw-alias-label-caption); font-size: 12px; line-height: 18px; }
.glass-advanced { display: flex; flex-direction: column; gap: 12px; }
.glass-advanced > summary {
  width: fit-content; padding: 2px 0; color: var(--dsw-alias-label-secondary); font-size: 12px; cursor: pointer;
  list-style: none; border-radius: 6px;
}
.glass-advanced > summary::-webkit-details-marker { display: none; }
.glass-advanced > summary::before { content: '›'; display: inline-block; width: 1em; transition: rotate var(--glass-instant) ease; }
.glass-advanced[open] > summary::before { rotate: 90deg; }
.glass-advanced > summary:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; }
.glass-advanced > summary > span { margin-left: 8px; color: var(--dsw-alias-label-caption); }
.glass-group > .glass-hint, .glass-group > .glass-warn { grid-column: auto; }
.glass-warn { color: var(--dsw-alias-state-warn-primary); font-size: 12px; line-height: 18px; }
`;
