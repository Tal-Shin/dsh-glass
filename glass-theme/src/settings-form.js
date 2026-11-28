/** The appearance form on the Plugins page: presets, switches, sliders and the self-check report. */
import { ID } from './tokens.js';
import { DEFAULTS, SWITCHES, RANGES, STEPS, snap, CHOICES, normalize } from './settings.js';
import { t, fill } from './text.js';
import { lensSupported } from './lens/maps.js';
import { TESTED_DSH, CHECKS, selfCheck } from './self-check.js';

/* ── Settings form ─────────────────────────────────────────────────────── */
/** Three looks for the glass, as most people would pick it: by how it looks, not by three
    numbers. Values off every preset show as custom. */
const PRESETS = {
  presetClear: { strength: 70, transparency: 80, blur: 8 },
  presetStandard: { strength: 50, transparency: 50, blur: 18 },
  presetCalm: { strength: 35, transparency: 25, blur: 26 },
};
const presetOf = (values) => Object.keys(PRESETS).find((name) => Object.entries(PRESETS[name]).every(([key, value]) => values[key] === value)) ?? null;
const FORM = [
  { key: 'color', rows: [['choice', 'backdrop']] },
  { key: 'glass', rows: [['presets'], ['advanced', ['strength', 'transparency', 'blur']], ['choice', 'refraction']] },
  { key: 'shape', rows: [['slider', 'radius']] },
  { key: 'interaction', rows: [['choice', 'motion']] },
];
const switchField = (field) => ({
  field,
  format: (value) => (typeof value === 'boolean' ? String(value) : ''),
  parse: (text) => {
    const value = String(text).trim();
    if (value === '') return { kind: 'clear' };
    return value === 'true' || value === 'false' ? { kind: 'set', value: value === 'true' } : undefined;
  },
});

export function registerSettings(ctx, scope, preview) {
  let React;
  let primitives;
  let slots;
  try {
    React = require('react');
    primitives = require('@deepseek-ai/dsh-client-ui-primitives');
    slots = ctx.get('slots');
  } catch (error) {
    console.warn('[glass-theme] settings form unavailable:', error && error.message);
    return;
  }
  const { SettingsForm, SettingsFormModel, Switch, settingsTextField, settingsNumberField } = primitives;
  if (!slots || !SettingsForm || !SettingsFormModel || !Switch || !settingsTextField || !settingsNumberField) return;
  const h = React.createElement;
  const KEYS = Object.keys(DEFAULTS);
  // Number fields format numbers (the text field would show them as ''); an emptied
  // field clears back to the bundle default.
  const model = new SettingsFormModel(scope, KEYS.map((key) => {
    if (SWITCHES.includes(key)) return switchField(key);
    return {
      ...(RANGES[key] ? settingsNumberField(key) : settingsTextField(key)),
      parse: (text) => {
        const value = String(text).trim();
        if (value === '') return { kind: 'clear' };
        if (RANGES[key]) {
          const number = Number(value);
          const [min, max] = RANGES[key];
          return Number.isFinite(number) && number >= min && number <= max ? { kind: 'set', value: snap(key, number) } : undefined;
        }
        return CHOICES[key].includes(value) ? { kind: 'set', value } : undefined;
      },
    };
  }));
  const state = model.bind(() => ({ ...model.shell(), ...Object.fromEntries(KEYS.map((key) => [key, model.field(key)])) }));
  ctx.effect(() => () => model.dispose(), 'glass-theme: settings model');
  const LABELS = Object.fromEntries(['title', 'description', 'save', 'saving', 'saveFailed', 'unavailable', 'readOnly', 'discard', 'reset', 'overridden'].map((key) => [key, t(key)]));
  const UNITS = { blur: 'px', radius: 'px' };

  function AppearanceConfig(props) {
    const snapshot = props.useAppearanceForm((value) => value);
    const draft = normalize(Object.fromEntries(KEYS.map((key) => [key, snapshot[key]?.text])));
    const draftKey = JSON.stringify(draft);
    // Live preview of the draft; leaving the page shows the saved values again.
    React.useEffect(() => { preview(draft); }, [draftKey]);
    React.useEffect(() => () => preview(null), []);
    if (props.view === 'summary') {
      const on = SWITCHES.filter((key) => draft[key]).map((key) => t(key));
      return h('span', null, on.join(' · ') || t('off'));
    }
    const disabled = !snapshot.writable || snapshot.saving;
    const slider = (key, off) => {
      const [min, max] = RANGES[key];
      return h('div', { key, className: 'glass-field' },
        h('label', { htmlFor: `apple-${key}` }, t(key)),
        h('input', {
          id: `apple-${key}`, type: 'range', min, max, step: STEPS[key] ?? 1, value: draft[key], disabled: disabled || off,
          onChange: (event) => props.edit(key, event.target.value),
        }),
        h('output', { htmlFor: `apple-${key}` }, `${draft[key]}${UNITS[key] ?? ''}`),
        key === 'blur' ? h('div', { className: 'glass-hint' }, t('blurHint')) : null);
    };
    const choice = (key, off) => h('div', { key, className: 'glass-field' },
      h('span', { id: `apple-${key}` }, t(key)),
      h('div', { className: 'glass-choices', role: 'radiogroup', 'aria-labelledby': `apple-${key}` },
        CHOICES[key].map((option) => h('button', {
          key: option, type: 'button', role: 'radio', 'aria-checked': String(draft[key] === option), disabled: disabled || off,
          onClick: () => props.edit(key, option),
        }, t(option)))),
      key === 'refraction' ? h('div', { className: 'glass-hint' }, lensSupported() ? t('refractionHint') : t('refractionUnsupported')) : null);
    const current = presetOf(draft);
    const presets = (off) => h('div', { key: 'presets', className: 'glass-field' },
      h('span', { id: 'glass-preset' }, t('preset')),
      h('div', { className: 'glass-choices', role: 'radiogroup', 'aria-labelledby': 'glass-preset' },
        Object.keys(PRESETS).map((name) => h('button', {
          key: name, type: 'button', role: 'radio', 'aria-checked': String(current === name), disabled: disabled || off,
          onClick: () => { for (const [key, value] of Object.entries(PRESETS[name])) props.edit(key, String(value)); },
        }, t(name)))),
      h('div', { className: 'glass-hint' }, t('presetHint')));
    const advanced = (keys, off) => h(Advanced, { key: 'advanced', custom: current === null }, keys.map((key) => slider(key, off)));
    const row = ([kind, key]) => {
      if (kind === 'presets') return presets(!draft.glass);
      if (kind === 'advanced') return advanced(key, !draft.glass);
      return null;
    };
    return h(SettingsForm, { labels: LABELS, state: snapshot, onSave: props.save, onDiscard: props.discard },
      h('div', { className: 'glass-form' },
        FORM.map((group) => h('section', { key: group.key, className: 'glass-group', 'data-off': String(!draft[group.key]) },
          h('div', { className: 'glass-group-head' },
            h('span', { className: 'glass-group-title' }, t(group.key)),
            h('span', { className: 'glass-group-note' }, t(`${group.key}Note`)),
            h(Switch, { checked: draft[group.key], label: t(group.key), disabled, onChange: (next) => props.edit(group.key, String(next)) })),
          group.rows.map(([kind, key]) => (kind === 'slider' ? slider(key, !draft[group.key]) : kind === 'choice' ? choice(key, !draft[group.key]) : row([kind, key]))))),
        h(Compatibility)));
  }
  /** The self-check's findings: version, leftover plugins, structure that no longer matches. */
  function Compatibility() {
    const raw = React.useSyncExternalStore(selfCheck.subscribe, selfCheck.read);
    const report = JSON.parse(raw);
    const lines = [];
    lines.push(h('div', { key: 'version', className: 'glass-hint' },
      report.version === TESTED_DSH || report.version === null
        ? fill(t('checkTested'), { version: TESTED_DSH })
        : fill(t('checkUntested'), { version: report.version, tested: TESTED_DSH })));
    if (report.legacy.length > 0) lines.push(h('div', { key: 'legacy', className: 'glass-warn', role: 'status' }, fill(t('checkLegacy'), { names: report.legacy.join('、') })));
    if (report.missing.length > 0) {
      lines.push(h('div', { key: 'missing', className: 'glass-warn', role: 'status' }, fill(t('checkMissing'), { parts: report.missing.map((key) => t(key)).join('、') })));
    } else {
      const unseen = CHECKS.filter((check) => !report.seen.includes(check.key)).map((check) => t(check.key));
      lines.push(h('div', { key: 'ok', className: 'glass-hint' },
        fill(t('checkOk'), { found: report.found, total: report.total }) + (unseen.length > 0 ? fill(t('checkUnseen'), { parts: unseen.join('、') }) : '')));
    }
    return h('section', { className: 'glass-group' },
      h('div', { className: 'glass-group-head' },
        h('span', { className: 'glass-group-title' }, t('compatibility'))),
      lines);
  }
  /** Fine-tune: closed while a preset fits, open when the values are custom. */
  function Advanced(props) {
    const [open, setOpen] = React.useState(props.custom);
    React.useEffect(() => { if (props.custom) setOpen(true); }, [props.custom]);
    return h('details', { className: 'glass-advanced', open, onToggle: (event) => setOpen(event.currentTarget.open) },
      h('summary', null, t('advanced'), props.custom ? h('span', null, t('customNote')) : null),
      open ? props.children : null);
  }

  slots.inject('plugins.bundle.config', () => slots.register(
    { name: 'plugins.bundle.config', key: ID, inject: () => ({ hooks: { appearanceForm: state }, ...model.actions() }) },
    AppearanceConfig,
  ));
}
