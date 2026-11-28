/** Palettes, and the colour and shape tokens every sheet reads, light and dark. */
export const ID = '@tal-shin/dsh-glass-theme';

const LIGHT = {
  bg: '#f5f5f7', layer1: '#fbfbfd', layer2: '#f2f2f7', layer3: '#e5e5ea', overlay: '#ffffff',
  composer: '#ffffff', control: '#ffffff', controlHover: '#f2f2f7',
  subtle: 'rgba(118, 118, 128, 0.08)', subtleHover: 'rgba(118, 118, 128, 0.12)', subtleActive: 'rgba(118, 118, 128, 0.18)',
  text: '#1d1d1f', textSecondary: '#5e5e63', textTertiary: '#68686d', textCaption: '#6e6e73', textDisabled: '#aeaeb2',
  accent: '#007aff', accentHover: '#0a6fe0', accentPressed: '#0058cc', accentText: '#0066cc',
  accentSoft: '#dcebff', accentSofter: '#eef5ff', onAccent: '#ffffff',
  success: '#248a3d', successSoft: '#dff5e3', caution: '#b25000', cautionSoft: '#fff1dc', critical: '#d70015', criticalSoft: '#ffe3e1',
  smoke: 'rgba(0, 0, 0, 0.28)', smokeStrong: 'rgba(0, 0, 0, 0.48)',
  scroll: 'rgba(0, 0, 0, 0.22)', scrollHover: 'rgba(0, 0, 0, 0.38)',
  shadowSoft: 'rgba(0, 0, 0, 0.06)', shadowHard: 'rgba(0, 0, 0, 0.04)', shadowDeep: 'rgba(0, 0, 0, 0.12)',
  stroke: '0, 0, 0',
};
const DARK = {
  bg: '#1c1c1e', layer1: '#232325', layer2: '#2c2c2e', layer3: '#3a3a3c', overlay: '#2c2c2e',
  composer: '#2c2c2e', control: '#3a3a3c', controlHover: '#48484a',
  subtle: 'rgba(120, 120, 128, 0.16)', subtleHover: 'rgba(120, 120, 128, 0.24)', subtleActive: 'rgba(120, 120, 128, 0.32)',
  text: '#f5f5f7', textSecondary: '#c7c7cc', textTertiary: '#aeaeb2', textCaption: '#98989d', textDisabled: '#636366',
  accent: '#0a84ff', accentHover: '#409cff', accentPressed: '#0071e3', accentText: '#64b0ff',
  accentSoft: '#0f2f55', accentSofter: '#0b2140', onAccent: '#ffffff',
  success: '#30d158', successSoft: '#12331c', caution: '#ff9f0a', cautionSoft: '#3a2a0c', critical: '#ff453a', criticalSoft: '#3b1513',
  smoke: 'rgba(0, 0, 0, 0.50)', smokeStrong: 'rgba(0, 0, 0, 0.70)',
  scroll: 'rgba(255, 255, 255, 0.24)', scrollHover: 'rgba(255, 255, 255, 0.40)',
  shadowSoft: 'rgba(0, 0, 0, 0.30)', shadowHard: 'rgba(0, 0, 0, 0.22)', shadowDeep: 'rgba(0, 0, 0, 0.45)',
  stroke: '255, 255, 255',
};

export const colorTokens = {};
export const shapeTokens = {};
const set = (name, light, dark = light) => { colorTokens[name] = { light, dark }; };
const shape = (name, light, dark = light) => { shapeTokens[name] = { light, dark }; };
const pair = (name, key) => set(name, LIGHT[key], DARK[key]);
const line = (name, a, b) => set(name, `rgba(${LIGHT.stroke}, ${a})`, `rgba(${DARK.stroke}, ${b})`);
const mix = (light, a, dark, b) => [`color-mix(in srgb, ${light} ${a}%, transparent)`, `color-mix(in srgb, ${dark} ${b}%, transparent)`];

// Apple's continuous corner. Pills and circles keep the shell's explicit round.
shape('--dsw-corner-shape', 'superellipse(2)');

// Type ramp: the same metrics the layout already settled on.
const ramp = (name, size, height, weight = 400) => shape(name, `${weight} ${size}px/${height}px var(--dsw-font-family)`);
ramp('--dsw-font-xxxs-11', 11, 15); ramp('--dsw-font-xxxs-strong-11', 11, 15, 500);
ramp('--dsw-font-xxs-12', 12, 18); ramp('--dsw-font-xxs-strong-12', 12, 18, 500);
ramp('--dsw-font-xs-13', 13, 20); ramp('--dsw-font-xs-strong-13', 13, 20, 500);
ramp('--dsw-font-s-14', 14, 22); ramp('--dsw-font-s-strong-14', 14, 22, 500);
ramp('--dsw-font-base-16', 15, 24); ramp('--dsw-font-base-strong-16', 15, 24, 500);
ramp('--dsw-font-m-18', 16, 26, 500); ramp('--dsw-font-l-20', 18, 26, 500); ramp('--dsw-font-xl-24', 21, 28, 500);

// Surfaces and masks.
pair('--dsw-alias-bg-base', 'bg'); pair('--dsw-alias-bg-layer-1', 'layer1'); pair('--dsw-alias-bg-layer-2', 'layer2');
pair('--dsw-alias-bg-layer-3', 'layer3'); pair('--dsw-alias-bg-overlay', 'overlay');
pair('--dsw-alias-bg-module-platform', 'layer2'); pair('--dsw-alias-bg-multi-select', 'layer3');
pair('--dsw-alias-bg-document-preview', 'layer1');
set('--dsw-alias-bg-skeleton', 'rgba(118, 118, 128, 0.10)', 'rgba(120, 120, 128, 0.20)');
set('--dsw-alias-bg-document-selection', ...mix(LIGHT.accent, 24, DARK.accent, 32));
pair('--dsw-alias-bg-mask-1', 'smoke'); pair('--dsw-alias-bg-mask-2', 'smoke'); pair('--dsw-alias-bg-mask-3', 'smokeStrong');
set('--dsw-alias-bg-mask-drop', 'rgba(245, 245, 247, 0.78)', 'rgba(28, 28, 30, 0.78)');
set('--dsw-alias-bg-mask-photo', 'rgba(0, 0, 0, 0.88)', 'rgba(0, 0, 0, 0.90)');

// Hairlines.
line('--dsw-alias-border-l1', 0.08, 0.08); line('--dsw-alias-border-l2', 0.12, 0.12);
line('--dsw-alias-border-l2-darkmode-thin', 0.12, 0.08); line('--dsw-alias-border-l3', 0.18, 0.16); line('--dsw-alias-border-l4', 0.26, 0.22);
set('--dsw-alias-border-inverted', 'transparent', 'rgba(255, 255, 255, 0.06)');
set('--dsw-alias-border-inverted2', 'transparent', 'rgba(255, 255, 255, 0.08)');

// Accent. Fills use the system blue; text uses the darker link blue, which
// keeps 4.5:1 on the light surfaces.
pair('--dsw-alias-brand-primary', 'accent'); pair('--dsw-alias-brand-primary-invert', 'onAccent');
pair('--dsw-alias-brand-text', 'text'); pair('--dsw-alias-brand-primary-new-colorprimary-new-color', 'accent');
pair('--dsw-alias-link', 'accentText'); pair('--dsw-alias-state-business-primary', 'accent');
pair('--dsw-alias-state-business-tertiary', 'accentSoft');

// Buttons.
pair('--dsw-alias-button-primary-fill', 'accent'); pair('--dsw-alias-button-primary-hover', 'accentHover');
set('--dsw-alias-button-primary-dimmed', 'rgba(118, 118, 128, 0.20)', 'rgba(120, 120, 128, 0.32)');
pair('--dsw-alias-button-info-fill', 'accent'); pair('--dsw-alias-button-info-hover', 'accentHover');
pair('--dsw-alias-button-contrast-fill', 'text');
pair('--dsw-alias-button-elevated-fill', 'control'); pair('--dsw-alias-button-floating-fill', 'control');
pair('--dsw-alias-button-floating-hover', 'controlHover');
pair('--dsw-alias-button-ghost-active-fill', 'subtle'); pair('--dsw-alias-button-ghost-active-hover', 'subtleHover');
pair('--dsw-alias-button-ghost-active-border', 'textTertiary');
set('--dsw-alias-button-tool-bar-fill', 'rgba(29, 29, 31, 0.55)', 'rgba(0, 0, 0, 0.60)');
set('--dsw-alias-button-tool-bar-fill-invisible', 'rgba(29, 29, 31, 0.40)', 'rgba(0, 0, 0, 0.46)');
set('--dsw-alias-button-tool-bar-hover', 'rgba(29, 29, 31, 0.70)', 'rgba(0, 0, 0, 0.75)');

// Rows and controls.
pair('--dsw-alias-interactive-bg-hover', 'subtleHover'); pair('--dsw-alias-interactive-bg-active', 'subtleActive');
set('--dsw-alias-interactive-bg-hover-accent', 'rgba(0, 122, 255, 0.08)', 'rgba(10, 132, 255, 0.14)');
set('--dsw-alias-interactive-bg-hover-danger', 'rgba(215, 0, 21, 0.08)', 'rgba(255, 69, 58, 0.14)');
pair('--dsw-alias-interactive-bg-hover-solid', 'controlHover'); set('--dsw-alias-switch-thumb', '#ffffff');

// Labels.
pair('--dsw-alias-label-primary', 'text'); set('--dsw-alias-label-primary-dimmed', 'rgba(29, 29, 31, 0.78)', 'rgba(245, 245, 247, 0.88)');
pair('--dsw-alias-label-primary-inverted', 'bg'); set('--dsw-alias-label-primary-foreground', '#ffffff', '#1c1c1e');
pair('--dsw-alias-label-primary-bluish', 'accentText'); pair('--dsw-alias-label-secondary', 'textSecondary');
pair('--dsw-alias-label-tertiary', 'textTertiary'); pair('--dsw-alias-label-caption', 'textCaption');
pair('--dsw-alias-label-dimmed', 'textDisabled'); pair('--dsw-alias-label-document-preview', 'textSecondary');
pair('--dsw-alias-label-deep-diving', 'accentText'); set('--dsw-alias-label-deep-diving-shimmer', '#5ac8fa', '#9ad7ff');
set('--dsw-alias-label-shimmer', 'rgba(29, 29, 31, 0.28)', 'rgba(245, 245, 247, 0.40)');

// States.
pair('--dsw-alias-state-success-primary', 'success'); pair('--dsw-alias-state-success-secondary', 'success');
pair('--dsw-alias-state-success-tertiary', 'successSoft'); pair('--dsw-alias-state-warn-primary', 'caution');
pair('--dsw-alias-state-warn-secondary', 'caution'); pair('--dsw-alias-state-warn-label', 'caution');
pair('--dsw-alias-state-warn-tertiary', 'cautionSoft'); pair('--dsw-alias-state-error-primary', 'critical');
pair('--dsw-alias-state-error-secondary', 'critical'); pair('--dsw-alias-state-idle-primary', 'textTertiary');

// Code and diffs.
set('--dsw-alias-code-diff-added', 'rgba(36, 138, 61, 0.10)', 'rgba(48, 209, 88, 0.14)');
set('--dsw-alias-code-diff-deleted', 'rgba(215, 0, 21, 0.09)', 'rgba(255, 69, 58, 0.14)');
set('--dsw-alias-file-diff-added-bg', '#e6f6ea', '#16301e'); set('--dsw-alias-file-diff-added-gutter', '#f0faf2', '#112417');
pair('--dsw-alias-file-diff-added-marker', 'success');
set('--dsw-alias-file-diff-deleted-bg', '#ffe9e8', '#3a1a18'); set('--dsw-alias-file-diff-deleted-gutter', '#fff3f2', '#2b1412');
pair('--dsw-alias-file-diff-deleted-marker', 'critical');
set('--dsw-alias-markdown-code-block', ...mix(LIGHT.layer1, 46, DARK.layer1, 46));
set('--dsw-alias-markdown-code-block-banner', ...mix(LIGHT.layer2, 50, DARK.layer2, 46));
pair('--dsw-alias-markdown-inline-code', 'subtleHover'); pair('--dsw-alias-markdown-code-segment-selected', 'control');
pair('--dsw-alias-markdown-code-segment-unselected', 'layer1'); pair('--dsw-alias-markdown-citation', 'layer2');
pair('--dsw-alias-markdown-tag', 'layer3'); pair('--dsw-alias-markdown-placeholder', 'subtle');
set('--dsw-alias-turn-trigger-bg', 'var(--dsw-alias-markdown-code-block)', 'var(--dsw-alias-interactive-bg-hover)');
set('--dsw-alias-turn-trigger-bg-hover', 'var(--dsw-alias-interactive-bg-hover)', 'var(--dsw-alias-interactive-bg-active)');

// Syntax colours in the spirit of Xcode's default themes.
set('--shiki-token-keyword', '#9b2393', '#fc5fa3'); set('--shiki-token-string', '#c41a16', '#fc6a5d');
set('--shiki-token-string-expression', '#c41a16', '#fc6a5d'); set('--shiki-token-comment', '#5d6c79', '#7f8c98');
set('--shiki-token-constant', '#272ad8', '#d9c97c'); set('--shiki-token-function', '#326d74', '#67b7a4');
set('--shiki-token-parameter', '#643820', '#fd8f3f'); set('--shiki-token-punctuation', '#3a3a3c', '#c7c7cc');
set('--shiki-token-link', LIGHT.accentText, DARK.accentText);

// Menus, tooltips, scrollbars.
set('--dsw-alias-menu-group-header-fill', ...mix(LIGHT.layer2, 78, DARK.layer2, 82));
pair('--dsw-alias-menu-icon', 'textSecondary');
set('--dsw-alias-tooltip-bg', '#1d1d1f', '#3a3a3c'); set('--dsw-alias-tooltip-key-bg', 'rgba(255, 255, 255, 0.14)', 'rgba(255, 255, 255, 0.12)');
set('--dsw-alias-toast-bg', '#1d1d1f', '#3a3a3c'); set('--dsw-alias-toast-label', '#ffffff', '#f5f5f7');
pair('--dsw-alias-scrollbar-bg-l1', 'scroll'); set('--dsw-alias-scrollbar-bg-l2', 'rgba(0, 0, 0, 0.30)', 'rgba(255, 255, 255, 0.30)');
pair('--dsw-alias-scrollbar-hover-l1', 'scrollHover'); set('--dsw-alias-scrollbar-hover-l2', 'rgba(0, 0, 0, 0.46)', 'rgba(255, 255, 255, 0.46)');

// Elevation. The ramp itself is in SHAPE_CSS; these are the shell's named levels.
const both = (fn) => [fn(LIGHT), fn(DARK)];
shape('--dsw-shadow-lv1-blur', ...both((c) => `0 2px 6px ${c.shadowSoft}`));
shape('--dsw-elevation-stroke', '0 0 0 .5px var(--dsw-elevation-stroke-color)');
shape('--dsw-elevation-stroke-color', 'var(--dsw-alias-border-l2)');
shape('--dsw-elevation-soft', ...both((c) => `var(--dsw-elevation-stroke), 0 1px 2px ${c.shadowSoft}`));
shape('--dsw-elevation-panel',
  'var(--dsw-elevation-stroke), inset 0 1px 0 #ffffffd1, 0 8px 24px -12px #25262826, 0 24px 52px -30px #25262838',
  'var(--dsw-elevation-stroke), inset 0 1px 0 #ffffff21, 0 8px 24px -12px #00000080, 0 24px 52px -30px #00000099');
shape('--dsw-elevation-prominent',
  'var(--dsw-elevation-stroke), inset 0 1px 0 #ffffffe6, 0 12px 32px -14px #2526282e, 0 32px 64px -32px #25262840',
  'var(--dsw-elevation-stroke), inset 0 1px 0 #ffffff26, 0 12px 32px -14px #00000099, 0 32px 64px -32px #000000b3');

// Focus and shell. The sidebar fill stays transparent because the preload
// forwards it to the native caption buttons.
pair('--dsw-focus-ring-color', 'accent'); set('--dsw-focus-ring-width', '2px');
set('--dsw-specific-sidebar-fill', 'transparent');
pair('--dsw-specific-sidebar-nav-item-active', 'subtleActive'); pair('--dsw-specific-sidebar-nav-item-active-accent', 'accentSoft');
pair('--dsw-specific-sidebar-nav-item-hover', 'subtleHover'); pair('--dsw-specific-input-major', 'composer');
pair('--dsw-specific-login-input', 'layer1'); set('--dsw-specific-selector', LIGHT.layer2, DARK.layer3);
set('--dsw-specific-tip', LIGHT.layer1, DARK.layer2);
set('--dsw-specific-bubble', ...mix('#e9e9ee', 62, '#3a3a3c', 58));
set('--dsw-specific-bubble-highlight', ...mix('#dedee3', 68, '#48484a', 62));
pair('--dsw-alias-settings-card-fill', 'layer1'); line('--dsw-alias-settings-card-stroke', 0.08, 0.10);
pair('--dsw-alias-onboarding-accent', 'accent'); pair('--dsw-alias-onboarding-card-fill', 'layer1');
line('--dsw-alias-onboarding-checkbox-border', 0.24, 0.20);
set('--dsw-alias-onboarding-secondary-fill', LIGHT.control, DARK.layer3);

// Static ramps: anything an alias list misses lands on the system palette.
const GREYS = {
  '00': '#ffffff', 50: '#fbfbfd', 60: '#f8f8fa', 75: '#f5f5f7', 100: '#f2f2f7', 150: '#e5e5ea', 200: '#d1d1d6',
  250: '#c7c7cc', 300: '#c7c7cc', 400: '#aeaeb2', 500: '#98989d', 550: '#8e8e93', 600: '#6e6e73', 700: '#636366',
  750: '#515154', 800: '#3a3a3c', 850: '#2c2c2e', 875: '#2c2c2e', 900: '#232325', 950: '#1c1c1e', 1000: '#000000',
};
for (const [step, value] of Object.entries(GREYS)) {
  if (!['250', '550'].includes(step)) set(`--dsw-static-neutral-bluish-${step}`, value);
  if (!['60', '75', '750', '875', '950'].includes(step)) set(`--dsw-static-neutral-${step}`, value);
}
const BLUE = { 50: LIGHT.accentSofter, 100: LIGHT.accentSoft, 300: '#7ab8ff', 400: '#4da3ff', 450: '#2b90ff', 500: LIGHT.accent, 600: LIGHT.accentHover, 800: LIGHT.accentPressed, 900: '#00408f' };
const BLUE_DARK = { 50: DARK.accentSofter, 100: DARK.accentSoft, 300: '#7ab8ff', 400: '#64b0ff', 450: DARK.accentHover, 500: DARK.accent, 600: DARK.accentHover, 800: '#0f2f55', 900: '#0b2140' };
for (const step of Object.keys(BLUE)) {
  set(`--dsw-static-deepseek-${step}`, BLUE[step], BLUE_DARK[step]);
  set(`--dsw-static-blue-${step}`, BLUE[step], BLUE_DARK[step]);
}
set('--dsw-static-deepseek-200', '#b3d4ff', '#123b6b');
set('--dsw-static-deepseek-700-delete', LIGHT.accentPressed, '#0f2f55');
set('--dsw-static-blue-50p', LIGHT.accentSofter, DARK.accentSofter); set('--dsw-static-blue-75', LIGHT.accentSoft, DARK.accentSoft);
set('--dsw-static-blue-950', '#002a60', '#081a33');
set('--dsw-static-green-100', LIGHT.successSoft, DARK.successSoft); set('--dsw-static-green-400', '#34c759');
set('--dsw-static-green-500', LIGHT.success, DARK.success); set('--dsw-static-green-900', '#12331c');
set('--dsw-static-green-500-a08', 'rgba(36, 138, 61, 0.08)', 'rgba(48, 209, 88, 0.08)');
set('--dsw-static-green-500-a12', 'rgba(36, 138, 61, 0.12)', 'rgba(48, 209, 88, 0.12)');
set('--dsw-static-amber-100', LIGHT.cautionSoft, DARK.cautionSoft); set('--dsw-static-amber-400', '#ff9f0a');
set('--dsw-static-amber-500', LIGHT.caution, DARK.caution); set('--dsw-static-amber-600', LIGHT.caution, DARK.caution);
set('--dsw-static-amber-900', '#3a2a0c');
set('--dsw-static-red-50', LIGHT.criticalSoft, DARK.criticalSoft); set('--dsw-static-red-100', LIGHT.criticalSoft, DARK.criticalSoft);
set('--dsw-static-red-400', '#ff6961'); set('--dsw-static-red-400-a12', 'rgba(255, 105, 97, 0.12)');
set('--dsw-static-red-500', '#ff3b30'); set('--dsw-static-red-600', LIGHT.critical, DARK.critical);
set('--dsw-static-red-600-a08', 'rgba(215, 0, 21, 0.08)', 'rgba(255, 69, 58, 0.08)'); set('--dsw-static-red-900', '#3b1513');
