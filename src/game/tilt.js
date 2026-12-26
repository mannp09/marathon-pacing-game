// Turning the way a phone is held into steering. Pure numbers, so every way of
// holding one can be tested.

const DEAD = 3; // degrees that do nothing
const FULL = 20; // degrees for a full turn of the wheel

const radians = (d) => (d * Math.PI) / 180;

/**
 * How far the right side of the screen is tipped down, in degrees.
 * @param {number} beta  tip from front to back, as the browser reports it
 * @param {number} gamma  tip from side to side
 * @param {number} turned  how the screen is turned: 0, 90, 180 or 270
 */
export function rollOf(beta, gamma, turned) {
  const [b, g, t] = [beta, gamma, turned].map(radians);
  const down = Math.cos(b) * Math.sin(g) * Math.cos(t) + Math.sin(b) * Math.sin(t);
  return (Math.asin(Math.max(-1, Math.min(1, down))) * 180) / Math.PI;
}

/** Steering from a roll, measured from the way the phone was held at the start. */
export function steerOf(roll, neutral) {
  const off = roll - neutral;
  const past = Math.max(0, Math.abs(off) - DEAD) / (FULL - DEAD);
  return Math.sign(off) * Math.min(1, past) || 0;
}
