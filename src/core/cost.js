// What a slope costs.
//
// Minetti and colleagues (2002) measured runners on a treadmill from 45% down
// to 45% up and fitted this curve, in joules per kilogram per meter. Speed is
// not in it: on a given slope, a meter costs the same however fast it is run.

const STEEPEST = 0.45; // the end of the measured range
const COEFFICIENTS = [155.4, -30.4, -43.3, 46.3, 19.5, 3.6];

/** Energy to run one meter on this grade (rise over run), in J per kg. */
export function costOfRunning(grade) {
  const i = Math.max(-STEEPEST, Math.min(STEEPEST, grade));
  return COEFFICIENTS.reduce((sum, c) => sum * i + c, 0);
}

export const FLAT_COST = costOfRunning(0);

/** How many flat meters one meter of this grade is worth. */
export const gradeFactor = (grade) => costOfRunning(grade) / FLAT_COST;
