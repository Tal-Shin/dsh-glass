/* ── Settings ──────────────────────────────────────────────────────────── */
export const DEFAULTS = {
  color: true, backdrop: 'wash',
  glass: true, strength: 50, transparency: 50, blur: 18, refraction: 'off',
  shape: true, radius: 22,
  interaction: true, motion: 'standard',
};
export const SWITCHES = ['color', 'glass', 'shape', 'interaction'];
export const RANGES = { strength: [0, 100], transparency: [0, 100], blur: [0, 40], radius: [8, 32] };
/** Must match .step() in index.js: the Host rejects anything else when saving. */
export const STEPS = { strength: 5, transparency: 5 };
export const snap = (key, value) => { const step = STEPS[key] ?? 1; return Math.round(value / step) * step; };
export const CHOICES = { motion: ['off', 'subtle', 'standard', 'lively'], backdrop: ['wash', 'vivid', 'plain'], refraction: ['off', 'lens'] };
export const MOTION = { off: [0, '.16s'], subtle: [0.5, '.16s'], standard: [1, '.2s'], lively: [1.6, '.24s'] };

export function normalize(raw) {
  const next = { ...DEFAULTS };
  for (const key of SWITCHES) {
    if (raw?.[key] === false || raw?.[key] === 'false') next[key] = false;
  }
  for (const [key, [min, max]] of Object.entries(RANGES)) {
    // An unsaved field arrives as '' or null, which Number() would read as 0.
    const text = raw?.[key];
    if (text === undefined || text === null || String(text).trim() === '') continue;
    const value = Number(text);
    if (Number.isFinite(value)) next[key] = Math.min(max, Math.max(min, snap(key, value)));
  }
  for (const [key, options] of Object.entries(CHOICES)) {
    if (options.includes(raw?.[key])) next[key] = raw[key];
  }
  return next;
}

const INLINE = ['--lg-alpha', '--lg-k', '--lg-blur', '--lg-radius', '--lg-motion', '--glass-spring-duration'];
export function paint(settings) {
  const root = document.documentElement;
  const put = (name, on, value) => (on ? root.style.setProperty(name, value) : root.style.removeProperty(name));
  const [motion, spring] = MOTION[settings.motion];
  // Transparency 0 is nearly solid paper, 100 is clear glass; 50 is the original .56.
  put('--lg-alpha', settings.glass, (0.92 - settings.transparency * 0.0072).toFixed(3));
  put('--lg-k', settings.glass, (settings.strength / 50).toFixed(2));
  put('--lg-blur', settings.glass, `${settings.blur}px`);
  put('--lg-radius', settings.shape, `${settings.radius}px`);
  put('--lg-motion', settings.interaction, String(motion));
  put('--glass-spring-duration', settings.interaction, spring);
  root.dataset.lgMotion = settings.interaction ? settings.motion : 'off';
  root.dataset.lgBackdrop = settings.backdrop;
  root.dataset.lgRefraction = settings.glass ? settings.refraction : 'off';
}
export function unpaint() {
  const root = document.documentElement;
  for (const name of INLINE) root.style.removeProperty(name);
  delete root.dataset.lgMotion;
  delete root.dataset.lgBackdrop;
  delete root.dataset.lgRefraction;
}
