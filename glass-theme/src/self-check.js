/* ── Self-check ────────────────────────────────────────────────────────────
   Much of the look leans on the shell's internal class names, which change when DSH
   does. Each check pairs a stable sign that a part of the shell is on screen (a data
   attribute the shell keeps for its own use) with the internal names the theme relies on
   there. A name that stays missing while its part is on screen means that part changed,
   and those rules fall back to the shell's own look; the settings page says which.
   Plugins merged into this one are reported too: their styles would fight these. */
export const TESTED_DSH = '0.2.2-rc.5';
export const CHECKS = [
  { key: 'checkComposer', when: '[data-composer-card]', need: ["[class*='an3WzG_root']", "[class*='GRgSLq_root']", "[class*='GRgSLq_add']"] },
  { key: 'checkSession', when: '[data-conversation-tabs]', need: ["[class*='an3WzG_scrollBody']", "header [class*='an3WzG_headerUtilities']"] },
  { key: 'checkSidebar', when: "[data-slot='sidebar']", need: ['._5Qcc8a_trigger'] },
  { key: 'checkMenu', when: '[data-menu-material]', need: ["[data-menu-material] > [class*='_material_1w4el']"] },
];
const LEGACY = [['liquid-glass', 'style[data-liquid-glass]'], ['cupertino', 'style[data-cupertino]'], ['pond-polish', 'style[data-pond-polish]']];
const dshVersion = () => /dsh-desktop\/([\w.+-]+)/.exec(navigator.userAgent)?.[1] ?? null;
/** What the checks found this run, for the settings page. */
export const selfCheck = (() => {
  const state = { found: new Set(), missing: new Map(), seen: new Set(), legacy: [] };
  const listeners = new Set();
  let snapshot = null;
  const publish = () => { snapshot = null; for (const listener of listeners) listener(); };
  return {
    state,
    publish,
    subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    read: () => (snapshot ??= JSON.stringify({
      version: dshVersion(),
      legacy: state.legacy,
      seen: [...state.seen],
      // Missing on two checks in a row: one miss can be a render in progress.
      missing: CHECKS.filter((check) => check.need.some((selector) => (state.missing.get(selector) ?? 0) >= 2)).map((check) => check.key),
      total: CHECKS.reduce((sum, check) => sum + check.need.length, 0),
      found: state.found.size,
    })),
  };
})();
export function mountSelfCheck() {
  const { state } = selfCheck;
  const warned = new Set();
  let timer = 0;
  const run = () => {
    timer = 0;
    let changed = false;
    for (const check of CHECKS) {
      if (!document.querySelector(check.when)) continue;
      if (!state.seen.has(check.key)) { state.seen.add(check.key); changed = true; }
      for (const selector of check.need) {
        if (state.found.has(selector)) continue;
        if (document.querySelector(selector)) {
          state.found.add(selector);
          state.missing.delete(selector);
          changed = true;
        } else {
          const misses = (state.missing.get(selector) ?? 0) + 1;
          state.missing.set(selector, misses);
          if (misses === 2) {
            changed = true;
            if (!warned.has(selector)) { warned.add(selector); console.warn(`[glass-theme] the shell no longer matches ${selector}; rules that rely on it fall back to the shell's look (tested on DSH ${TESTED_DSH}, running ${dshVersion() ?? 'unknown'})`); }
          }
        }
      }
    }
    const legacy = LEGACY.filter(([, selector]) => document.querySelector(selector)).map(([name]) => name);
    if (legacy.join() !== state.legacy.join()) { state.legacy = legacy; changed = true; }
    if (changed) selfCheck.publish();
  };
  // Checked at most every two seconds while the page changes, and never on a busy frame.
  const observer = new MutationObserver(() => { if (!timer) timer = setTimeout(() => requestIdleCallback?.(run, { timeout: 1000 }) ?? run(), 2000); });
  observer.observe(document.body, { childList: true, subtree: true });
  const first = setTimeout(run, 1500);
  return () => { observer.disconnect(); clearTimeout(timer); clearTimeout(first); };
}
