/**
 * glass-theme — Client half: the one appearance bundle.
 *
 * Each concern has exactly one owner here, and four of them can be switched on and
 * off from the Plugins page:
 *
 *   base    where the floating cards sit; always on. It reads its materials from
 *           --lg-* variables, so the same geometry paints solid without the glass group.
 *   color   system palette, text contrast, selection, background wash.
 *   glass   every translucent surface: panels, composer, menus, dialogs, thin cards.
 *   shape   the corner ladder, every shadow, the type stack.
 *   motion  press feedback, surfaces settling in, switches, keyboard focus.
 *
 * Derived from the shell layer of @cngtn/dsh-cngtn-pond 1.5.1 (MIT); the pond itself is
 * the separate, optional koi-pond bundle. The frame stays at z-index 1 and its panels
 * stay translucent, so an optional canvas at z-index 0 shows through without either
 * bundle knowing the other.
 *
 * Hashed class names are matched by substring. When DSH renames one, that surface goes
 * back to the shell's own opaque fill and nothing else changes.
 *
 * Everything lives in `ctx.effect`, so disabling the bundle removes all of it.
 */
window.__ModuleLoader__.load({
  id: '@tal-shin/dsh-glass-theme',
  factory(require) {
//@module ./tokens.js
//@module ./css/base.js
//@module ./css/color.js
//@module ./css/glass.js
//@module ./css/shape.js
//@module ./css/motion.js
//@module ./settings.js
//@module ./text.js
//@module ./lens/maps.js
//@module ./lens/lens.js
//@module ./interaction.js
//@module ./motion.js
//@module ./entry.js
//@module ./self-check.js
//@module ./settings-form.js
//@module ./shell-rules.js
//@module ./index.js
  },
});
