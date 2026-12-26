// Where the gels go.

import { MAX_GELS } from './link.js';

/** Add one in the middle of the longest stretch without any. */
export function addGel(gels) {
  if (gels.length >= MAX_GELS) return gels;
  const stops = [0, ...gels, 1];
  let widest = 1;
  for (let k = 2; k < stops.length; k++) {
    if (stops[k] - stops[k - 1] > stops[widest] - stops[widest - 1] + 1e-9) widest = k;
  }
  return [...gels, (stops[widest - 1] + stops[widest]) / 2].sort((a, b) => a - b);
}

/** Move one, keeping it on the course. Order is not kept, so indexes stay put during a drag. */
export const moveGel = (gels, index, to) => gels.map((g, k) => (k === index ? Math.max(0, Math.min(1, to)) : g));

export const dropGel = (gels, index) => gels.filter((_, k) => k !== index);
