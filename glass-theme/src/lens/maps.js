/* ── Refraction lens ───────────────────────────────────────────────────────
   A page cannot hand WebGL the pixels behind an element, so the bending itself
   happens in the compositor: an SVG displacement filter used as a backdrop filter.
   What has to be computed are the maps: how far each pixel bends, and how brightly
   each part of the rim catches the light. They are pure functions of the card's size and
   corner, built once per size on a canvas (a few milliseconds) and kept for reuse. */
export const SVG_NS = 'http://www.w3.org/2000/svg';
export const lensSupported = () => {
  try {
    return CSS.supports('backdrop-filter', 'url(#x)') || CSS.supports('-webkit-backdrop-filter', 'url(#x)');
  } catch {
    return false;
  }
};

/**
 * The glass surface. The lens and the sheen are both drawn from it, so light bends and
 * shines off one shape. Across the rim, from the outer edge (t = 0) to where the glass goes
 * flat (t = 1), the height is a convex squircle: steep at the edge, level towards the middle.
 */
const surface = (t) => (1 - (1 - t) ** 4) ** 0.25;
const slope = (t) => {
  const a = Math.max(t - 0.001, 0);
  const b = Math.min(t + 0.001, 1);
  return (surface(b) - surface(a)) / (b - a);
};
/* How far the picture shifts across the rim. A pixel at t (0 at the edge, 1 where the glass
   goes flat) shows what lies at t - a(1 - t)^3, in rim widths: the edge reaches a rim widths
   out past the card and squeezes that strip in, (1 + 3a) times at the very edge, easing to
   none where it meets the flat middle. It can never fold or mirror, whatever a is. A surface
   whose glass cannot reach past its edge uses t + a(1 - t)^3 instead, which magnifies and
   stays in order for a below 1/3. (A ray traced through the surface bends so hard at the
   steep edge that the rim folds onto itself and reads as a flat band.) The direction is the
   surface's own. */
export const BEND_LIMIT = 0.6;
/** How far the surface leans away from the viewer across the rim: 1 is a vertical wall. */
const TILT_PROFILE = Float32Array.from({ length: 128 }, (_, i) => {
  const lean = slope(Math.max(i / 127, 0.002));
  return lean / Math.hypot(1, lean);
});
const profile = (table, t) => table[Math.round(Math.min(Math.max(t, 0), 1) * 127)];
const smoothstep = (a, b, x) => {
  const u = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return u * u * (3 - 2 * u);
};
/** corner-shape: superellipse(k) is |x|^n + |y|^n = 1 with n = 2^k; round is n = 2. */
export const cornerExponent = (value) => {
  const match = /superellipse\(\s*(-?[\d.]+)/.exec(String(value ?? ''));
  if (match) {
    const n = 2 ** parseFloat(match[1]);
    if (Number.isFinite(n)) return Math.min(Math.max(n, 1.2), 12);
  }
  return value === 'squircle' ? 4 : 2;
};

/** Two box passes each way: close to a Gaussian, linear in the radius. */
function smoothField(source, width, height, radius) {
  let a = Float32Array.from(source);
  let b = new Float32Array(source.length);
  const span = 2 * radius + 1;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < height; y++) {
      const row = y * width;
      let sum = 0;
      for (let x = -radius; x <= radius; x++) sum += a[row + Math.min(width - 1, Math.max(0, x))];
      for (let x = 0; x < width; x++) {
        b[row + x] = sum / span;
        sum += a[row + Math.min(width - 1, x + radius + 1)] - a[row + Math.max(0, x - radius)];
      }
    }
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let y = -radius; y <= radius; y++) sum += b[Math.min(height - 1, Math.max(0, y)) * width + x];
      for (let y = 0; y < height; y++) {
        a[y * width + x] = sum / span;
        sum += b[Math.min(height - 1, y + radius + 1) * width + x] - b[Math.max(0, y - radius) * width + x];
      }
    }
  }
  return a;
}

/**
 * For each pixel, at scale pixels per CSS pixel, over the card and a margin of pad around
 * it: its distance in from the card's edge and the direction the edge faces there. The corner is the card's real corner shape, so the
 * light bends and shines along the outline the eye sees. Deep in a corner the distance has a
 * crease on the diagonal; the direction comes from a smoothed copy so light does not break
 * there, while the distance stays exact.
 */
export function glassField(width, height, radius, exponent, scale, pad = 0) {
  const w = Math.max(1, Math.round((width + 2 * pad) * scale));
  const h = Math.max(1, Math.round((height + 2 * pad) * scale));
  const hx = width / 2;
  const hy = height / 2;
  const r = Math.max(0.5, Math.min(radius, hx, hy));
  const n = exponent;
  const depth = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const qy = Math.abs((y + 0.5) / scale - pad - hy) - (hy - r);
    for (let x = 0; x < w; x++) {
      const qx = Math.abs((x + 0.5) / scale - pad - hx) - (hx - r);
      let d;
      if (qx > 0 && qy > 0) {
        // First-order distance to |x|^n + |y|^n = r^n: the level value over its slope.
        const ax = qx / r;
        const ay = qy / r;
        const f = (ax ** n + ay ** n) ** (1 / n);
        const g = Math.sqrt(ax ** (2 * n - 2) + ay ** (2 * n - 2)) / f ** (n - 1);
        d = ((1 - f) * r) / g;
      } else {
        d = r - Math.max(qx, qy);
      }
      depth[y * w + x] = d;
    }
  }
  const soft = smoothField(depth, w, h, Math.max(1, Math.round(2 * scale)));
  const nx = new Float32Array(w * h);
  const ny = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const gx = soft[y * w + Math.min(w - 1, x + 1)] - soft[y * w + Math.max(0, x - 1)];
      const gy = soft[Math.min(h - 1, y + 1) * w + x] - soft[Math.max(0, y - 1) * w + x];
      const len = Math.hypot(gx, gy) || 1;
      // Distance grows inward, so the outward facing is against its slope.
      nx[i] = -gx / len;
      ny[i] = -gy / len;
    }
  }
  return { w, h, depth, nx, ny };
}

/**
 * Displacement map over the card and its margin. Red and green carry the x and y shift (128
 * is none): inside the rim each pixel samples from further out, or, where the glass cannot
 * reach past its edge, from further in, which magnifies. Blue is how near the edge the
 * pixel is, which sets how much its blur eases off. Alpha is how much of the pixel the card
 * covers, which the filter's output is trimmed to.
 */
export function lensMap({ w, h, depth, nx, ny }, bezel, outward, ramp = bezel, scale = 1) {
  const sign = outward ? 1 : -1;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const image = g.createImageData(w, h);
  const data = image.data;
  for (let i = 0; i < w * h; i++) {
    const t = depth[i] / bezel;
    // Past the edge nothing shows, except the pixel the edge cuts through.
    const shift = t >= 1 ? 0 : t >= 0 ? (1 - t) ** 3 : depth[i] > -1.5 ? 1 : 0;
    const o = i * 4;
    data[o] = Math.round(128 + sign * nx[i] * shift * 127);
    data[o + 1] = Math.round(128 + sign * ny[i] * shift * 127);
    // How near the edge, falling in a straight line from 1 at the edge to 0 at `ramp` in:
    // the filter turns this into how far its blur eases off.
    data[o + 2] = Math.round(Math.min(Math.max(1 - depth[i] / ramp, 0), 1) * 255);
    // Coverage falls over one map pixel. When the map is drawn smaller than the card, the
    // filter steepens this back to one CSS pixel (see LENS_MAP_PIXELS), so the outline stays
    // where it was and as crisp.
    data[o + 3] = Math.round(Math.min(Math.max(depth[i] * scale + 0.5, 0), 1) * 255);
  }
  g.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * Sheen: four rows of white, one per direction the rim can face (right, left, down, up).
 * A pixel's brightness comes from how far the surface leans there, to the tenth power, and
 * how squarely it faces that direction. The high power keeps the light to the steep outer
 * pixel or two: a band that fades over ten pixels read as the bevel of a second, larger pane
 * around the glass. It still narrows where the rim turns away and follows each corner.
 */
export function sheenMap({ w, h, depth, nx, ny }, bezel) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h * 4;
  const g = canvas.getContext('2d');
  const image = g.createImageData(w, h * 4);
  const data = image.data;
  data.fill(255);
  const faces = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let i = 0; i < w * h; i++) {
    const t = depth[i] / bezel;
    const tilt = t < 1 ? profile(TILT_PROFILE, t) : 0;
    for (let k = 0; k < 4; k++) {
      const facing = nx[i] * faces[k][0] + ny[i] * faces[k][1];
      const value = facing > 0 ? tilt ** 10 * facing ** 1.5 : 0;
      data[(k * w * h + i) * 4 + 3] = Math.round(value * 255);
    }
  }
  g.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * Where liquid glass goes: the control layer that floats over the content. The reading
 * surfaces, the three cards, stay calm frosted sheets.
 *   reach    how far past the edge the glass reads, so the rim can draw in and squeeze what
 *            lies just outside. 0 where the surface scrolls its own content, which would
 *            clip a reaching layer and scroll with it; there the rim magnifies what lies
 *            under it instead.
 *   press    'squash' flattens like a pad under a finger, 'swell' grows like a drop, null
 *            for none.
 *   pressOn  'surface' counts presses on the surface but not on its buttons, which have
 *            their own press; 'any' counts presses anywhere in it.
 */
export const SURFACES = [
  // 9px: the seat leaves 10px on the scrollbar side, and anything past the seat scrolls it
  // sideways, which lifts the composer.
  { name: 'composer', selector: '[data-composer-card]', reach: 9, press: 'squash', pressOn: 'surface' },
  { name: 'tabs', selector: 'header [data-conversation-tabs]', reach: 0, press: 'swell', pressOn: 'any' },
  { name: 'toolbar', selector: "header [class*='an3WzG_headerUtilities']", reach: 6, press: null },
  { name: 'menu', selector: '[data-menu-material]', reach: 9, press: null },
];
export const SURFACE_SELECTOR = SURFACES.map((surface) => surface.selector).join(', ');

/**
 * Most map pixels a lens filter may carry. The browser copies the map into every frame once
 * for each primitive that reads it, nine times in the five-level ramp, and the copies, not
 * the blurs, were what held the whole page to 80 fps on a 240 Hz display behind a 855 x 116
 * map (2026-11-08: 97 KB of map 237 fps, 152 KB 161, 387 KB 70-81). The maps are smooth
 * fields, so a card larger than this gets a smaller map the filter stretches back over it;
 * side by side only the outline's antialiasing differed, which the filter steepens back.
 */
const LENS_MAP_PIXELS = 10000;
export const lensMapScale = (width, height) => Math.min(1, Math.max(0.25, Math.sqrt(LENS_MAP_PIXELS / Math.max(1, width * height))));
