/** Entry: applies the sheets and mounts every part inside ctx.effect, so disabling the bundle removes all of it. */
import { ID, colorTokens, shapeTokens } from './tokens.js';
import { BASE_CSS } from './css/base.js';
import { COLOR_CSS } from './css/color.js';
import { GLASS_CSS } from './css/glass.js';
import { SHAPE_CSS } from './css/shape.js';
import { MOTION_CSS } from './css/motion.js';
import { MOTION, normalize, paint, unpaint } from './settings.js';
import { lensSupported } from './lens/maps.js';
import { mountLens } from './lens/lens.js';
import {
  mountHighlight, mountWorkspaceToggle, mountOrigin, mountDroplet, mountDepth, mountWriting,
} from './interaction.js';
import { mountEntry, retireBootVeil } from './entry.js';
import { mountShellRuleFixes } from './shell-rules.js';
import { selfCheck, mountSelfCheck } from './self-check.js';
import { registerSettings } from './settings-form.js';

function apply(ctx) {
  ctx.effect(() => mountWorkspaceToggle(), 'glass-theme: workspace menu toggle');
  ctx.effect(() => retireBootVeil(), 'glass-theme: retire the startup veil');
  ctx.effect(() => mountShellRuleFixes(), 'glass-theme: shell selectors that restyle the page');
  let scope = null;
  try {
    const forms = ctx.get('configForms');
    scope = forms && typeof forms.get === 'function' ? forms.get('glass-theme') : null;
  } catch {
    scope = null;
  }
  let preview = null;
  if (scope) registerSettings(ctx, scope, (next) => preview?.(next));

  ctx.effect(() => {
    // One element per group, in a fixed order, so switching a group off never
    // reorders the cascade.
    // Increase Contrast joins in here: its sheets are nearly solid, so a lens would have nothing to bend.
    const lessTransparency = window.matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more)');
    const sheets = {};
    const sources = { base: BASE_CSS, color: COLOR_CSS, glass: GLASS_CSS, shape: SHAPE_CSS, motion: MOTION_CSS };
    for (const [name, text] of Object.entries(sources)) {
      const element = document.createElement('style');
      element.dataset.plugin = ID;
      element.dataset.pluginCss = `${ID}/${name}`;
      element.textContent = text;
      (document.head ?? document.documentElement).append(element);
      sheets[name] = element;
    }

    let saved = normalize(null);
    let draft = null;
    let tokenKey = '';
    let dropTokens = null;
    let lens = null;
    let dropHighlight = null;
    let dropOrigin = null;
    let dropWriting = null;
    let dropEntry = null;
    let dropDroplet = null;
    let dropDepth = null;
    const dropCheck = mountSelfCheck();
    // Read-only, for tools/smoke.mjs: the self-check report as JSON.
    globalThis.__dshGlassCheck = () => selfCheck.read();

    const sync = () => {
      const current = draft ?? saved;
      sheets.color.media = current.color ? 'all' : 'not all';
      sheets.glass.media = current.glass ? 'all' : 'not all';
      sheets.shape.media = current.shape ? 'all' : 'not all';
      sheets.motion.media = current.interaction ? 'all' : 'not all';
      paint(current);

      const key = `${current.color}/${current.shape}`;
      if (key !== tokenKey) {
        tokenKey = key;
        dropTokens?.();
        dropTokens = ctx.theme.overrideTokens(ID, { ...(current.color ? colorTokens : {}), ...(current.shape ? shapeTokens : {}) });
      }

      if (current.glass && !dropHighlight) dropHighlight = mountHighlight();
      else if (!current.glass && dropHighlight) { dropHighlight(); dropHighlight = null; }
      if (current.glass && !dropDepth) dropDepth = mountDepth();
      else if (!current.glass && dropDepth) { dropDepth(); dropDepth = null; }
      if (current.interaction && !dropOrigin) dropOrigin = mountOrigin();
      else if (!current.interaction && dropOrigin) { dropOrigin(); dropOrigin = null; }
      if (current.interaction && !dropWriting) dropWriting = mountWriting();
      else if (!current.interaction && dropWriting) { dropWriting(); dropWriting = null; }
      if (current.interaction && !dropEntry) dropEntry = mountEntry();
      else if (!current.interaction && dropEntry) { dropEntry(); dropEntry = null; }
      if (current.interaction && !dropDroplet) dropDroplet = mountDroplet();
      else if (!current.interaction && dropDroplet) { dropDroplet(); dropDroplet = null; }

      // Not just hidden: with no glass to bend, the map and its observers do not run.
      const wanted = current.glass && current.refraction === 'lens' && lensSupported() && !lessTransparency.matches;
      if (wanted && !lens) {
        lens = mountLens({
          strength: () => (draft ?? saved).strength / 50,
          // The composer keeps its own frosting, as GLASS_CSS clamps it for each theme, so
          // text behind it dissolves; menus keep enough to read their items over anything;
          // the header's controls sit over the quiet top of the sheet and need little.
          blur: (name) => {
            const b = (draft ?? saved).blur;
            const dark = document.body.hasAttribute('data-ds-dark-theme');
            const clamp = (low, high) => Math.min(Math.max(b, low), high);
            if (name === 'composer') return dark ? clamp(20, 28) : clamp(14, 22);
            if (name === 'menu') return dark ? clamp(18, 30) : clamp(14, 30);
            return clamp(4, 12);
          },
          motion: () => {
            const c = draft ?? saved;
            return c.interaction ? MOTION[c.motion][0] : 0;
          },
        });
      }
      else if (!wanted && lens) { lens.dispose(); lens = null; }
      else if (lens) lens.refresh();
    };
    const fold = () => {
      try {
        const snapshot = scope?.getSnapshot?.();
        if (snapshot?.status === 'ready' && snapshot.value) saved = normalize(snapshot.value);
      } catch {
        /* keep the last good values */
      }
      sync();
    };
    const unsubscribe = scope?.subscribe ? scope.subscribe(fold) : null;
    lessTransparency.addEventListener('change', sync);
    // A mount that throws must still hand back the cleanup below, or whatever mounted before
    // it stays attached for the life of the page.
    try { fold(); } catch (error) { console.error('[glass-theme] apply failed', error); }
    preview = (next) => {
      draft = next;
      sync();
    };
    // Each step on its own: one that throws must not leave the rest attached. On 2026-11-08 an
    // older copy of this bundle stayed live after hot reloads, twice over, with its pointer,
    // key and resize listeners; its highlight still repainted the glass on every pointer move
    // and held hovering over the composer to about 160 fps.
    return () => {
      preview = null;
      const steps = [
        () => { if (typeof unsubscribe === 'function') unsubscribe(); },
        () => lessTransparency.removeEventListener('change', sync),
        () => lens?.dispose(),
        () => dropCheck(),
        () => { delete globalThis.__dshGlassCheck; },
        () => dropHighlight?.(),
        () => dropOrigin?.(),
        () => dropWriting?.(),
        () => dropEntry?.(),
        () => dropDroplet?.(),
        () => dropDepth?.(),
        () => dropTokens?.(),
        () => unpaint(),
        () => { for (const element of Object.values(sheets)) element.remove(); },
      ];
      for (const step of steps) {
        try { step(); } catch (error) { console.error('[glass-theme] cleanup step failed', error); }
      }
    };
  }, 'glass-theme: appearance');
}

export default { inject: ['theme'], apply };
