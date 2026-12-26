// Wind and heat. The numbers here are made up for the game, not taken from a study.

export const WIND = 0.14; // what the strongest gust adds for someone alone
export const SHELTER = 0.8; // the share of the wind that a runner in front takes
const STILL_AIR = 0.04; // saved by tucking in on a calm day
const HOTTER = 0.34; // extra fuel burned at full heat
export const COOLED = 0.3; // heat a cup takes away

/** Gusts come and go along the road, the same every time. */
export const gustAt = (at) => 0.72 + 0.28 * Math.sin(at * 31 + 1) * Math.sin(at * 12.7);

/** What a meter costs in this air, next to a still day alone. `shelter` runs from 0 to 1. */
export const dragOf = (race, at, shelter) => (1 + (race.wind ?? 0) * WIND * gustAt(at) * (1 - SHELTER * shelter)) * (1 - STILL_AIR * shelter);

/** How fast heat builds, per real second. The day gets hotter and hard work makes it worse. */
export const warming = (race, at, effort) => (race.heat ?? 0) * (0.012 + 0.05 * at) * (effort / 0.78) ** 2;

/** How much faster fuel goes at this heat. */
export const burnOf = (heat) => 1 + HOTTER * heat;
export const HEAT_COST = HOTTER;
