// What the elves' songs do to the looks of whoever hears them, of any side: the
// sleeper's pose, and the hushed, who are half gone even for their own friends. The
// rings and the lights around them are in auras.js.

import { approach, smooth, TAU } from './unit-kit.js';

/** How deep asleep a unit is, 0 to 1, kept up to date in `st`. */
export function dozing(u, st, dt) {
  st.doze = approach(st.doze || 0, u.isAsleep ? 1 : 0, dt * 4);
  return st.doze < 0.01 ? 0 : smooth(st.doze);
}

/** Bends a pose to that of somebody asleep on their feet, chin on the chest; a mount hangs its head as well. */
export function slump(P, b, st, clock, k) {
  const breath = Math.sin(clock * 1.15 + st.seed * TAU);
  const sway = Math.sin(clock * 0.6 + st.seed * 9);
  P.rot(b.rider ?? b.torso, (0.16 + 0.035 * breath) * k, 0, 0.05 * sway * k);
  if (b.head !== undefined) P.mixRot(b.head, 0.62 + 0.05 * breath, 0, 0.17, k);
  if (b.neck !== undefined) P.rot(b.neck, (0.5 + 0.03 * breath) * k, 0, 0);
}

const STEPS = 15; // as many shades of gone as the number leaves room for

/**
 * Writes the tint of copy `i`: a warm brightening for a moment when it is hit
 * (`flash`, 0 to 1), and how hushed it is, which rides along in the red.
 */
export function writeTint(colors, i, flash, hush) {
  colors[i * 3] = 1 + 1.5 * flash + 4 * Math.round(hush * STEPS);
  colors[i * 3 + 1] = 1 + 0.75 * flash;
  colors[i * 3 + 2] = 1 + 0.6 * flash;
}

/**
 * Lets a material of such copies read that number: every other pixel of the hushed
 * is left out, which needs no sorting, and the rest turns silver green.
 */
export function hushable(shader) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHush;').replace(
    '#include <color_vertex>',
    /* glsl */ `#include <color_vertex>
vHush = 0.0;
#ifdef USE_INSTANCING_COLOR
  float hushSteps = floor( instanceColor.r / 4.0 );
  vColor.r *= 1.0 - 4.0 * hushSteps / instanceColor.r;
  vHush = hushSteps / ${STEPS.toFixed(1)};
#endif`,
  );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vHush;')
    .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nvec2 hushCell = mod( floor( gl_FragCoord.xy ), 2.0 );\nif ( hushCell.x != hushCell.y && vHush > 0.3 + 0.4 * hushCell.x ) discard;')
    .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 0.3, 0.5, 0.38 ), 0.16 * vHush );');
}
