/* ── apply ──────────────────────────────────────────────────────────────── */
/**
 * The Client plugin body.
 *
 * Three effects, in the order the site layers itself: the pond first (so its
 * canvas exists before anything is measured), then the token layer, then the
 * stylesheet.
 *
 * `ctx.effect` runs its callback synchronously and takes the returned disposer,
 * so a failure inside one of them is caught here and reported with a real stack
 * instead of taking the whole web boot down as "entry failed". The theme is
 * allowed to be the only thing that works: if the canvas cannot be created, the
 * paper palette still applies.
 */

import { readStored, normalizeSettings, connectHostSettings } from './settings.js';
import { mountPond, injectStyles } from './mount.js';
import { openPanel, exposeApi } from './panel.js';
import { registerBundleConfig } from './config-form.js';

/**
 * A "Pond" button in the Settings header, for the floating panel.
 *
 * Same service rule as the config form: \`ctx.get\`, never \`ctx.inject\`. Optional
 * throughout — if the slot is missing, the console API and the bundle's own
 * settings page still work.
 */
function installSettingsButton(ctx) {
  let slots;
  try {
    slots = typeof ctx.get === 'function' ? ctx.get('slots') : undefined;
  } catch {
    return;
  }
  if (!slots || typeof slots.register !== 'function') return;

  let React;
  try {
    React = require('react');
  } catch {
    return;
  }

  function PondButton() {
    return React.createElement(
      'button',
      {
        type: 'button',
        title: 'Pond settings',
        onClick: () => openPanel(),
        style: {
          height: '28px',
          padding: '0 10px',
          border: '0.5px solid var(--dsw-alias-border-l2)',
          borderRadius: 'var(--dsw-radius-sm, 10px)',
          background: 'transparent',
          color: 'var(--dsw-alias-label-secondary)',
          font: 'var(--dsw-font-xs-13, 13px/20px var(--dsw-font-family))',
          cursor: 'pointer',
        },
      },
      String(navigator.language || '').toLowerCase().startsWith('zh') ? '锦鲤' : 'Pond'
    );
  }

  try {
    slots.inject('settings.action', () =>
      slots.register({ name: 'settings.action', id: 'koi-pond', order: 20 }, PondButton)
    );
  } catch (error) {
    console.warn('[koi-pond] settings button unavailable:', error && error.message);
  }
}

/** Client plugin body: the pond, the token layer, then the stylesheet. */
function apply(ctx, config) {
  try {
    // The Host config is the source of truth; the cache and the patch defaults
    // are only fallbacks. Connecting first means the very first seed already
    // uses the saved school.
    connectHostSettings(ctx);
    const settings = normalizeSettings({ ...(config ?? {}), ...readStored() });
    ctx.effect(() => mountPond(settings), 'koi-pond: koi pond');
    ctx.effect(() => injectStyles(), 'koi-pond: stylesheet');
    exposeApi();
    registerBundleConfig(ctx);
    installSettingsButton(ctx);
  } catch (error) {
    console.error('[koi-pond] apply failed:', error && (error.stack || error.message));
    throw error;
  }
}
