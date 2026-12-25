// How toys move: snappy, with too much of everything.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (k) => clamp(k) ** 2 * (3 - 2 * clamp(k));
export const mix = (a, b, k) => a + (b - a) * k;
export const TAU = Math.PI * 2;

/** Values at moments, [[t, v], ...], with soft starts and stops between them. */
export function keys(t, list) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (t < list[i][0]) return mix(list[i - 1][1], list[i][1], smooth((t - list[i - 1][0]) / (list[i][0] - list[i - 1][0])));
  return list[list.length - 1][1];
}

/** What a ruler on the edge of a table does when it is let go: `hz` swings a second, dying away. */
export const twang = (t, hz, fade) => (t < 0 ? 0 : Math.exp(-t / fade) * Math.cos(t * TAU * hz));
/** The same, starting from rest. */
export const wobble = (t, hz, fade) => (t < 0 ? 0 : Math.exp(-t / fade) * Math.sin(t * TAU * hz));
/** From 0 to 1 and a little too far before it settles. */
export const pop = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);
/** A wave that fits `n` times into a round of k = 0 to 1. */
export const wave = (k, n = 1, at = 0) => Math.sin((k * n + at) * TAU);
/** Hops: 0 on the ground, 1 at the top, `n` in a round. */
export const hop = (k, n = 1, at = 0) => Math.abs(Math.sin((k * n + at) * Math.PI));
/** Squeezes a bone and lets it bulge out, or the other way round. */
export const squash = (b, k) => b.scale.set(b.scale.x / Math.sqrt(1 + k), b.scale.y * (1 + k), b.scale.z / Math.sqrt(1 + k));
export const hide = (b, much) => b.scale.setScalar(Math.max(0.001, much));
