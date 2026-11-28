/** The in-page settings panel and the window.koiPond console API. */
import { PALETTE_PRESETS, VARIETIES } from './world.js';
import { DEFAULTS, readStored, normalizeSettings, diag, applySettings } from './settings.js';
import { activeEngine } from './mount.js';

/**
 * The Pond panel: three controls, no host form API.
 *
 * DSH's bundle-config slot hands a plugin a host-owned form whose shape is not
 * part of the published contract, so this panel is plain DOM instead: it renders
 * with the theme's own tokens, works whether or not the slot exists, and cannot
 * break the settings page if it fails.
 */
let panel = null;

function panelStyles() {
  return {
    position: 'fixed',
    top: '96px',
    right: '24px',
    width: '268px',
    zIndex: '60',
    padding: '14px 16px 12px',
    borderRadius: 'var(--dsw-radius-md, 12px)',
    border: '0.5px solid var(--dsw-alias-border-l2)',
    backgroundColor: 'color-mix(in srgb, var(--dsw-alias-bg-overlay, #ffffff) 86%, transparent)',
    backdropFilter: 'blur(20px) saturate(150%)',
    WebkitBackdropFilter: 'blur(20px) saturate(150%)',
    boxShadow: 'var(--dsw-shadow-lv3)',
    color: 'var(--dsw-alias-label-primary)',
    font: 'var(--dsw-font-xs-13, 13px/20px var(--dsw-font-family))',
  };
}

function row() {
  const el = document.createElement('div');
  el.style.cssText = 'display:flex;align-items:center;gap:10px;margin-top:10px';
  return el;
}

function label(text) {
  const el = document.createElement('span');
  el.textContent = text;
  el.style.cssText = 'flex:0 0 58px;color:var(--dsw-alias-label-secondary)';
  return el;
}

/** The count the pond is actually drawing, so the slider never lies. */
function liveFishCount(fallback) {
  if (activeEngine !== null) {
    try {
      return activeEngine.world.koi.length;
    } catch {
      // fall through to the stored value
    }
  }
  return fallback;
}

export function openPanel() {
  if (panel !== null && panel.isConnected) {
    panel.remove();
    panel = null;
    return;
  }
  if (typeof document === 'undefined' || document.body === null) return;

  const current = normalizeSettings(readStored());
  const card = document.createElement('div');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Pond settings');
  Object.assign(card.style, panelStyles());

  const head = row();
  head.style.marginTop = '0';
  const title = document.createElement('strong');
  title.textContent = 'Pond';
  title.style.cssText = 'flex:1;font-weight:600';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Close');
  close.style.cssText =
    'border:0;background:transparent;color:var(--dsw-alias-label-tertiary);font-size:16px;line-height:1;cursor:pointer;padding:2px 4px';
  close.addEventListener('click', () => openPanel());
  head.append(title, close);

  // Fish count.
  const fishRow = row();
  const fishLabel = label('Fish');
  const fish = document.createElement('input');
  fish.type = 'range';
  fish.min = '3';
  fish.max = '12';
  fish.step = '1';
  fish.value = String(current.fish ?? liveFishCount(5));
  fish.style.cssText = 'flex:1;accent-color:var(--dsw-alias-brand-primary)';
  const fishValue = document.createElement('span');
  fishValue.textContent = fish.value;
  fishValue.style.cssText = 'flex:0 0 18px;text-align:right;font-variant-numeric:tabular-nums';
  fish.addEventListener('input', () => {
    fishValue.textContent = fish.value;
    applySettings({ fish: Number(fish.value) });
  });
  fishRow.append(fishLabel, fish, fishValue);

  // Palette.
  const paletteRow = row();
  const paletteLabel = label('Colour');
  const palette = document.createElement('select');
  palette.style.cssText =
    'flex:1;min-width:0;padding:3px 6px;border-radius:var(--dsw-radius-xs, 6px);border:0.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:inherit;font:inherit';
  for (const [value, text] of [
    ['mixed', 'Mixed'],
    ['warm', 'Warm (red, gold)'],
    ['cool', 'Cool (blue, silver)'],
    ['mono', 'Ink only'],
  ]) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = text;
    palette.append(option);
  }
  palette.value = current.palette;
  palette.addEventListener('change', () => applySettings({ palette: palette.value }));
  paletteRow.append(paletteLabel, palette);

  // Young koi.
  const youngRow = row();
  const youngLabel = document.createElement('label');
  youngLabel.style.cssText = 'display:flex;align-items:center;gap:8px;color:var(--dsw-alias-label-secondary);cursor:pointer';
  const young = document.createElement('input');
  young.type = 'checkbox';
  young.checked = current.young;
  young.style.accentColor = 'var(--dsw-alias-brand-primary)';
  young.addEventListener('change', () => applySettings({ young: young.checked }));
  youngLabel.append(young, document.createTextNode('Two young koi'));
  youngRow.append(youngLabel);

  card.append(head, fishRow, paletteRow, youngRow);
  document.body.append(card);
  panel = card;
}

/** Re-read the stored values into an open panel, after a console-API change. */
export function refreshPanel() {
  if (panel === null || !panel.isConnected) return;
  const current = normalizeSettings(readStored());
  const [fish, palette, young] = panel.querySelectorAll('input[type="range"], select, input[type="checkbox"]');
  if (fish) {
    fish.value = String(current.fish ?? liveFishCount(Number(fish.value)));
    const value = fish.nextElementSibling;
    if (value) value.textContent = fish.value;
  }
  if (palette) palette.value = current.palette;
  if (young) young.checked = current.young;
}

/** A console and script handle, so the pond can be retuned without the panel. */
export function exposeApi() {
  if (typeof window === 'undefined') return;
  window.koiPond = {
    get: () => (activeEngine !== null ? activeEngine.getOptions() : normalizeSettings(readStored())),
    set: (patch) => applySettings(patch ?? {}),
    open: () => openPanel(),
    reset: () => applySettings(DEFAULTS),
    palettes: PALETTE_PRESETS,
    varieties: VARIETIES,
    /** What the settings wiring reached, for support and for the tests. */
    diag: () => ({ ...diag, notes: [...diag.notes] }),
    /** The live school, for checking what the pond actually drew. */
    list: () =>
      activeEngine === null
        ? []
        : activeEngine.world.koi.map((k) => ({ id: k.id, variety: k.variety, accent: k.accent })),
  };
}
