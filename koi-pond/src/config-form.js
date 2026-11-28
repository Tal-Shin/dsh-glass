/** The pond's form on the Plugins page. */
import { PALETTE_PRESETS } from './world.js';
import { diag } from './settings.js';

/**
 * The bundle's own settings page.
 *
 * The Plugins page dispatches \`plugins.bundle.config\` with the bundle's package
 * name as the key, and renders whatever is registered there between the bundle's
 * description and its rows. Registering is what makes the pond settings appear
 * on the marketplace/plugins page rather than only in a floating panel.
 *
 * The form is the shell's own \`SettingsFormModel\`, driven by the Host-backed
 * config scope (\`configForms.get('koi-pond')\`), so Save, Discard, the dirty
 * flag and the write path behave like the shipped bundle forms.
 *
 * Services are reached through \`ctx.get\`, not \`ctx.inject\`: a dynamic client
 * package's ctx facade exposes optional lookup by name, while \`inject\` is a
 * framework verb it deliberately withholds. Everything is optional — if either
 * service is missing, the theme keeps working and the floating Pond panel plus
 * the console API remain.
 */
export function registerBundleConfig(ctx) {
  let slots;
  let configForms;
  try {
    slots = typeof ctx.get === 'function' ? ctx.get('slots') : undefined;
    configForms = typeof ctx.get === 'function' ? ctx.get('configForms') : undefined;
  } catch (error) {
    console.warn('[koi-pond] settings services unavailable:', error && error.message);
    return;
  }
  diag.slots = !!slots && typeof slots.register === 'function';
  diag.configForms = !!configForms && typeof configForms.get === 'function';
  if (!diag.slots) {
    diag.notes.push('no slots service');
    console.warn('[koi-pond] no slots service; pond settings stay in the floating panel');
    return;
  }
  if (!diag.configForms) {
    diag.notes.push('no configForms service');
    console.warn('[koi-pond] no configForms service; pond settings stay in the floating panel');
    return;
  }

  let React;
  let primitives;
  try {
    React = require('react');
    primitives = require('@deepseek-ai/dsh-client-ui-primitives');
  } catch (error) {
    diag.notes.push('primitives: ' + (error && error.message));
    console.warn('[koi-pond] settings form unavailable:', error && error.message);
    return;
  }
  diag.primitives = true;
  const { SettingsForm, SettingsFormModel, SettingsValueField, settingsNumberField, settingsTextField } = primitives;
  if (!SettingsForm || !SettingsFormModel || !SettingsValueField || !settingsNumberField || !settingsTextField) {
    diag.notes.push('settings primitives incomplete');
    console.warn('[koi-pond] settings primitives missing; using the floating panel only');
    return;
  }

  try {
    const scope = configForms.get('koi-pond');
    const model = new SettingsFormModel(scope, [
      {
        ...settingsNumberField('fish'),
        parse: (text) => {
          const value = Number(text.trim());
          return Number.isInteger(value) && value >= 3 && value <= 12
            ? { kind: 'set', value }
            : undefined;
        },
      },
      {
        ...settingsTextField('palette'),
        parse: (text) => {
          const value = text.trim();
          return PALETTE_PRESETS.includes(value) ? { kind: 'set', value } : undefined;
        },
      },
    ]);

    // The bound snapshot carries the shell flags *and* one entry per field, which
    // is exactly what \`SettingsForm\` and \`SettingsValueField\` read.
    const state = model.bind(() => ({
      ...model.shell(),
      fish: model.field('fish'),
      palette: model.field('palette'),
    }));

    diag.formModel = true;
    ctx.effect(() => () => model.dispose(), 'koi-pond: config form');

    const LABELS = {
      title: 'Pond',
      description: 'How many koi swim behind the shell, and which colours they carry.',
      save: 'Save',
      saving: 'Saving…',
      saveFailed: 'Could not save. Try again.',
      unavailable: 'Settings are unavailable right now.',
      readOnly: 'This profile is read-only.',
      discard: 'Discard',
      reset: 'Reset',
      overridden: 'Overridden',
    };

    function PondConfig(props) {
      const view = props && props.view;
      const snapshot = props.usePondForm((value) => value);

      if (view === 'summary') {
        return React.createElement(
          'span',
          null,
          (snapshot.fish && snapshot.fish.text ? snapshot.fish.text : '—') +
            ' fish · ' +
            (snapshot.palette && snapshot.palette.text ? snapshot.palette.text : 'mixed')
        );
      }

      const disabled = !snapshot.writable || snapshot.saving;

      return React.createElement(
        SettingsForm,
        {
          labels: LABELS,
          state: snapshot,
          onSave: props.save,
          onDiscard: props.discard,
        },
        React.createElement(SettingsValueField, {
          id: 'cngtn-pond-fish',
          label: 'Fish (3–12)',
          text: snapshot.fish ? snapshot.fish.text : '',
          numeric: true,
          invalid: snapshot.fish ? snapshot.fish.invalid : false,
          invalidLabel: 'Enter a whole number between 3 and 12.',
          disabled,
          onEdit: (value) => props.edit('fish', value),
        }),
        React.createElement(SettingsValueField, {
          id: 'cngtn-pond-palette',
          label: 'Colour',
          text: snapshot.palette ? snapshot.palette.text : '',
          hint: 'mixed · warm · cool · mono',
          invalid: snapshot.palette ? snapshot.palette.invalid : false,
          invalidLabel: 'Use one of: mixed, warm, cool, mono.',
          disabled,
          onEdit: (value) => props.edit('palette', value),
        })
      );
    }

    diag.injectCalled = true;
    slots.inject('plugins.bundle.config', () => {
      diag.injectCallbackRan = true;
      try {
        const dispose = slots.register(
          {
            name: 'plugins.bundle.config',
            key: '@tal-shin/dsh-koi-pond',
            // The framework turns each hook into a \`useXxx\` prop and spreads the
            // actions alongside it — the same face the shipped bundle forms use.
            inject: () => ({ hooks: { pondForm: state }, ...model.actions() }),
          },
          PondConfig
        );
        diag.bundleConfigRegistered = true;
        return dispose;
      } catch (error) {
        diag.notes.push('register threw: ' + (error && error.message));
        console.warn('[koi-pond] slot register failed:', error && error.message);
        return () => {};
      }
    });
  } catch (error) {
    diag.notes.push('register: ' + (error && error.message));
    console.warn('[koi-pond] bundle config registration failed:', error && error.message);
  }
}
