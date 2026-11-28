/**
 * Rules in the shell's own sheets that make every inserted node restyle the whole page, each
 * rewritten in place to a selector that matches the same elements and that the browser can
 * invalidate narrowly. Only the selector changes: the declarations, their order in the sheet
 * and the cascade stay the shell's. A rule this list does not name exactly is left alone, so
 * after a DSH update that renames or fixes one, this does nothing for it.
 */
const SHELL_RULE_FIXES = new Map([
  // FilesBody.module.css: content a filled file navigator covers stays laid out but hidden.
  // The shell's own comment says a :has() without a subject restyles the document after any
  // DOM change; the [data-files-navigator-row] anchor it added still did, 34.5 ms a time
  // (2026-11-28, DSH 0.2.2-rc.5), because what follows the :has() is any child. The same
  // children, found from the navigator's side: after it, or before it with :has() on themselves.
  ['[data-files-navigator-row]:has(> ._4EiRdG_navigator._4EiRdG_fill) > :not(._4EiRdG_navigator)',
    '[data-files-navigator-row] > ._4EiRdG_navigator._4EiRdG_fill ~ :not(._4EiRdG_navigator), '
    + '[data-files-navigator-row] > :not(._4EiRdG_navigator):has(~ ._4EiRdG_navigator._4EiRdG_fill)'],
  // Its twin under (width < 768px), where every navigator layout fills the row.
  ['[data-files-navigator-row]:has(> ._4EiRdG_navigator:not(._4EiRdG_wholePage)) > :not(._4EiRdG_navigator)',
    '[data-files-navigator-row] > ._4EiRdG_navigator:not(._4EiRdG_wholePage) ~ :not(._4EiRdG_navigator), '
    + '[data-files-navigator-row] > :not(._4EiRdG_navigator):has(~ ._4EiRdG_navigator:not(._4EiRdG_wholePage))'],
]);

export function mountShellRuleFixes() {
  /** [rule, original selector] for every rule this rewrote, to put back on dispose. */
  const changed = [];
  const fixRules = (rules) => {
    for (const rule of rules) {
      if (rule.selectorText !== undefined) {
        const to = SHELL_RULE_FIXES.get(rule.selectorText);
        if (!to) continue;
        const from = rule.selectorText;
        rule.selectorText = to;
        // A browser that cannot parse the new selector keeps the old one.
        if (rule.selectorText !== from) changed.push([rule, from]);
      } else if (rule.cssRules) fixRules(rule.cssRules);
    }
  };
  const fixSheet = (sheet) => {
    let rules = null;
    try { rules = sheet?.cssRules; } catch { /* a sheet from another origin */ }
    if (rules) fixRules(rules);
  };
  for (const sheet of document.styleSheets) fixSheet(sheet);
  // Shell plugins add their sheets when they first load, and new ones when they hot-reload.
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      const target = record.target.nodeType === Node.TEXT_NODE ? record.target.parentNode : record.target;
      if (target?.localName === 'style') fixSheet(target.sheet);
      for (const node of record.addedNodes) if (node.localName === 'style') fixSheet(node.sheet);
    }
  });
  observer.observe(document.head, { childList: true, subtree: true, characterData: true });
  return () => {
    observer.disconnect();
    for (const [rule, from] of changed.reverse()) {
      try { rule.selectorText = from; } catch { /* the sheet is gone */ }
    }
  };
}
