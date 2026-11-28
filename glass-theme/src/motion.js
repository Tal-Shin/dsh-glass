/* Motion has four tiers, and everything moves on one of them.
     instant  --glass-instant, .1s: hover and colour, no spring.
     control  --glass-control, .2s: a state changing in place.
     spring   --glass-spring-duration on --glass-spring: switches and surfaces. The one
              tier the motion setting changes.
     page     at most PAGE_MS: the page itself changing, so never stretched by that setting.
              Parts of a page ride along on RISE for PART_MS, without a delayed start.
   DSH owns menu dismissal; the theme never reattaches removed surfaces for a second exit.
   Frequent actions get the short version or none. Typing gets none. */
export const PAGE_MS = 260;
export const PART_MS = 160;
export const RISE = 'cubic-bezier(.22, 1, .36, 1)';

/** The theme's spring as an easing, and its length in ms under the motion setting. */
export function appleSpring() {
  const style = getComputedStyle(document.documentElement);
  const easing = (style.getPropertyValue('--glass-spring') || getComputedStyle(document.body).getPropertyValue('--glass-spring')).trim() || 'ease-out';
  return { easing, ms: (parseFloat(style.getPropertyValue('--glass-spring-duration')) || 0.2) * 1000 };
}

/**
 * Liquid motion. Glass that moves like a liquid has surface tension: it gives a little, runs
 * past where it is going and gathers itself in one soft rebound, never a bounce. Each spring is
 * sampled once into a linear() easing or into keyframes, so the compositor plays it at the
 * display's full rate with no script per frame, whatever the shell is doing.
 *   response   period in seconds
 *   damping    ratio; .7 runs about 4.6% past and comes back once
 */
const liquidCurves = new Map();
export function springCurve(response, damping, steps = 48) {
  const key = `${response}/${damping}/${steps}`;
  let curve = liquidCurves.get(key);
  if (curve) return curve;
  const omega = (2 * Math.PI) / response;
  const decay = damping * omega;
  const turn = omega * Math.sqrt(Math.max(1e-6, 1 - damping * damping));
  const at = (t) => (t <= 0 ? 0 : 1 - Math.exp(-decay * t) * (Math.cos(turn * t) + (decay / turn) * Math.sin(turn * t)));
  // Over once what is left is under a thousandth of the way.
  const duration = Math.log(1000) / decay;
  const values = Array.from({ length: steps + 1 }, (_, i) => (i === steps ? 1 : at((duration * i) / steps)));
  curve = { at, duration, easing: `linear(${values.map((v) => +v.toFixed(4)).join(', ')})` };
  liquidCurves.set(key, curve);
  return curve;
}

/**
 * A drop moving from one box to another along one axis: the leading edge rides a quick spring
 * and the trailing edge a slower one, so on the way it stretches and, keeping its volume,
 * thins; on arrival the leading edge runs a touch past and both settle. Boxes are { start,
 * size } on the moving axis. Returns keyframes against the final box with the transform origin
 * at its start: translate, scale along, scale across. amount 0 keeps it rigid. bounds { min,
 * max } is the wall it meets: the edge running past stops there and the drop flattens against
 * it, since a transform past a scrolling bar's edge would scroll it.
 */
export function dropletFrames(from, to, amount = 1, steps = 60, bounds = null) {
  const lead = springCurve(0.26, 0.72);
  const trail = springCurve(0.4, 0.8);
  const duration = Math.max(lead.duration, trail.duration);
  const forward = to.start + to.size / 2 >= from.start + from.size / 2;
  const frames = [];
  for (let i = 0; i <= steps; i++) {
    const t = (duration * i) / steps;
    const b = trail.at(t);
    const a = b + (lead.at(t) - b) * amount;
    const head = forward ? a : b;
    const tail = forward ? b : a;
    let start = from.start + (to.start - from.start) * tail;
    let end = from.start + from.size + (to.start + to.size - from.start - from.size) * head;
    if (bounds) {
      start = Math.max(start, bounds.min);
      end = Math.min(end, bounds.max);
    }
    const size = Math.max(1, end - start);
    // How much longer than it would be with both edges together, which it pays for in girth.
    const rest = from.size + (to.size - from.size) * b;
    const across = Math.min(1.06, Math.max(0.82, 1 - 0.35 * (size / Math.max(1, rest) - 1)));
    frames.push(i === steps
      ? { offset: 1, shift: 0, along: 1, across: 1 }
      : { offset: i / steps, shift: start - to.start, along: size / to.size, across });
  }
  return { frames, duration };
}

/** Analytic damped spring, matching the CSS curve's .8 damping ratio. */
export function stepSpring(spring, dt) {
  const omega = 30;
  const damping = .8;
  const frequency = omega * Math.sqrt(1 - damping * damping);
  const offset = spring.value - spring.target;
  const decay = Math.exp(-damping * omega * dt);
  const cosine = Math.cos(frequency * dt);
  const sine = Math.sin(frequency * dt);
  const tail = (spring.velocity + damping * omega * offset) / frequency;
  spring.value = spring.target + decay * (offset * cosine + tail * sine);
  spring.velocity = decay * (spring.velocity * cosine - (damping * omega * tail + frequency * offset) * sine);
}

/** One owner per page transition, including its snapshots and cancellation cleanup. */
export function createMotionPlayer() {
  let current = null;
  const cancel = () => {
    const running = current;
    if (!running) return;
    current = null;
    for (const animation of running.animations) animation.cancel();
    running.finish();
  };
  const play = (animations, tidy) => {
    cancel();
    let done = false;
    const running = {
      animations: animations.filter(Boolean),
      finish: () => {
        if (done) return;
        done = true;
        if (current === running) current = null;
        tidy?.();
      },
    };
    current = running;
    Promise.allSettled(running.animations.map((animation) => animation.finished)).then(running.finish);
  };
  return { play, cancel };
}
