// The runner's engine and the runner's tank.
//
// Effort is power as a share of the most the runner can produce with oxygen
// (VO2max). Everything is per kilogram, so body mass only matters for turning
// grams of gel into joules per kilogram.

const JOULES_PER_ML_OXYGEN = 20.9;
const JOULES_PER_KCAL = 4184;
const JOULES_PER_GRAM_CARB = 4 * JOULES_PER_KCAL;

export const MASS = 70; // kg, the example runner in Rapoport (2010)
export const STORE_KCAL = 1600; // typical trained leg muscle (1250) plus liver (350), same paper
export const GEL_GRAMS = 25;
export const ABSORB_GRAMS_PER_HOUR = 60; // about what the gut passes on from glucose alone
export const WALL_EFFORT = 0.5; // what is left once the store is empty

/** The full store, in J per kg. */
export const STORE = (STORE_KCAL * JOULES_PER_KCAL) / MASS;
export const GEL = (GEL_GRAMS * JOULES_PER_GRAM_CARB) / MASS;
/** The fastest the gut hands carbohydrate over, in W per kg. */
export const ABSORB = (ABSORB_GRAMS_PER_HOUR * JOULES_PER_GRAM_CARB) / MASS / 3600;

/** Top aerobic power in W per kg, from VO2max in ml per kg per minute. */
export const topPower = (vo2max) => (vo2max * JOULES_PER_ML_OXYGEN) / 60;

const EASY_SHARE = 0.45;
const RISE = 1.73;
const BEND = 2.5;

/**
 * Carbohydrate burned, as a share of the energy being used. Flat when easy,
 * then steep. Passes 1 near 80% effort: past there more glycogen is broken
 * down than is burned with oxygen, and the rest becomes lactate.
 */
export const carbShare = (effort) => Math.max(EASY_SHARE, RISE * effort ** BEND);

/** Carbohydrate leaving the store, in W per kg. */
export const carbBurn = (effort, power) => effort * power * carbShare(effort);

/** The effort at which burning exactly matches this supply. */
function effortFedBy(supply, power) {
  let low = 0;
  let high = 1;
  for (let k = 0; k < 40; k++) {
    const middle = (low + high) / 2;
    if (carbBurn(middle, power) < supply) low = middle;
    else high = middle;
  }
  return low;
}

/** The most effort left with an empty store, given what the gut is handing over. */
export const emptyEffort = (supply, power) => Math.max(WALL_EFFORT, effortFedBy(supply, power));

/**
 * The share of VO2max a trained runner can hold for this many seconds, from
 * Daniels and Gilbert (1979). It sets the fastest goal the page offers.
 */
export function holdable(seconds) {
  const t = seconds / 60;
  return 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
}
