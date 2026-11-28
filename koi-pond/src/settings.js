/**
 * The pond's settings: defaults, the localStorage cache, the Host config scope that is the
 * source of truth, and the debounced write back to it.
 */

import { PALETTE_PRESETS } from './world.js';
import { activeEngine } from './mount.js';
import { refreshPanel } from './panel.js';

/** Layer identity for the token override; also the plugin's display id. */
export const ID = '@tal-shin/dsh-koi-pond';

/** Required Client services: the theme registry owns the token layer. */
const inject = ['theme'];

/**
 * Pond settings.
 *
 * Three sources, in increasing priority:
 *
 *  1. the defaults below;
 *  2. the bundle's own \`config\` in \`cordis.patch.yml\`, so a profile can ship a
 *     house style;
 *  3. what the user picked in the Pond panel, kept in \`localStorage\` so it
 *     survives a restart without any host write.
 *
 * The values are validated here rather than trusted: a config file is just
 * text, and an out-of-range count would either empty the pond or flood it.
 */
const STORAGE_KEY = 'cngtn-pond:settings';
export const DEFAULTS = { fish: null, young: true, palette: 'mixed' };

export function readStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw === null ? {} : JSON.parse(raw);
    return parsed !== null && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function normalizeSettings(raw) {
  const source = raw !== null && typeof raw === 'object' ? raw : {};
  const fish = Number.isFinite(source.fish) ? Math.min(12, Math.max(3, Math.round(source.fish))) : null;
  const palette = PALETTE_PRESETS.includes(source.palette) ? source.palette : DEFAULTS.palette;
  const young = typeof source.young === 'boolean' ? source.young : DEFAULTS.young;
  return { fish, young, palette };
}

function persistSettings(next) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // A blocked storage API must not stop the pond from changing.
  }
}

/**
 * The Host-backed config scope for this bundle, when one is reachable. It is the
 * source of truth: the plugin page's form writes here, and the pond follows it.
 * `localStorage` remains a cache and the fallback when no Host scope exists.
 */
let hostScope = null;

/** The settings the engine is currently drawing, so folds can skip no-ops. */
let appliedSettings = null;

/** What the settings wiring managed to reach; surfaced by `koiPond.diag()`. */
export const diag = {
  slots: false,
  configForms: false,
  primitives: false,
  formModel: false,
  bundleConfigRegistered: false,
  injectCalled: false,
  hostScope: false,
  injectCallbackRan: false,
  settingsButtonRegistered: false,
  notes: [],
};

/**
 * Apply a settings patch.
 *
 * Two rules, and both were learned the hard way:
 *
 * 1. **The engine follows the user immediately.** A slider drag must not wait
 *    for a Host round-trip, and the panel must never show a value the pond is
 *    not drawing.
 * 2. **The Host write is debounced and latest-wins.** Firing one write per
 *    keystroke queued revisions that collided, and the fold from a superseded
 *    write could land last — a rapid palette cycle used to end on whichever
 *    value happened to win the race.
 *
 * The fold still applies an incoming value, but only when it differs from what
 * the engine already draws, so a debounced write echoing back is a no-op instead
 * of a re-seed.
 */
let hostWriteTimer = 0;

function scheduleHostWrite() {
  if (hostScope === null) return;
  if (hostWriteTimer !== 0) clearTimeout(hostWriteTimer);
  hostWriteTimer = setTimeout(() => {
    hostWriteTimer = 0;
    if (hostScope === null) return;
    const latest = normalizeSettings(readStored());
    try {
      const snapshot = hostScope.getSnapshot();
      if (!snapshot || !snapshot.writable) return;
      // Only the fields that actually differ, so an unchanged document is not
      // rewritten on every interaction.
      for (const field of ['fish', 'young', 'palette']) {
        const current = snapshot.value ? snapshot.value[field] : undefined;
        if (current !== latest[field]) hostScope.set(field, latest[field]);
      }
    } catch (error) {
      console.warn('[koi-pond] host write failed:', error && error.message);
    }
  }, 250);
}

export function applySettings(patch) {
  const next = normalizeSettings({ ...readStored(), ...patch });
  persistSettings(next);
  applyToEngine(next);
  scheduleHostWrite();
  refreshPanel();
  return next;
}

/** Push a normalized settings object into the live engine. */
function applyToEngine(next) {
  // `setOptions` re-seeds the school, so an identical value must not be applied
  // twice: a fold that echoes what we just wrote would otherwise restart the
  // pond on every keystroke.
  if (
    appliedSettings !== null &&
    appliedSettings.fish === next.fish &&
    appliedSettings.young === next.young &&
    appliedSettings.palette === next.palette
  ) {
    return;
  }
  appliedSettings = { fish: next.fish, young: next.young, palette: next.palette };
  if (activeEngine === null) return;
  try {
    activeEngine.setOptions(next);
  } catch (error) {
    console.error('[koi-pond] settings failed:', error && error.message);
  }
}

/**
 * Follow the Host config scope.
 *
 * The plugin page's form saves through the Host, which is what the config
 * document is for; without this subscription the save would be recorded and the
 * pond would keep drawing the old school until a restart. Every ready snapshot
 * is folded into the cache and applied, so the form, the panel and the console
 * API all describe the same pond.
 */
export function connectHostSettings(ctx) {
  let configForms;
  try {
    configForms = typeof ctx.get === 'function' ? ctx.get('configForms') : undefined;
  } catch {
    return;
  }
  if (!configForms || typeof configForms.get !== 'function') return;

  try {
    const scope = configForms.get('koi-pond');
    hostScope = scope;
    diag.hostScope = true;

    const fold = () => {
      try {
        const snapshot = scope.getSnapshot();
        if (!snapshot || snapshot.status !== 'ready' || !snapshot.value) return;
        const next = normalizeSettings({ ...readStored(), ...snapshot.value });
        persistSettings(next);
        applyToEngine(next);
        refreshPanel();
      } catch (error) {
        diag.notes.push('fold: ' + (error && error.message));
      }
    };

    ctx.effect(() => scope.subscribe(fold), 'koi-pond: host config');
    fold();
  } catch (error) {
    diag.notes.push('host scope: ' + (error && error.message));
    console.warn('[koi-pond] host config unavailable:', error && error.message);
  }
}
