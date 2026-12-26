// Numbers that more than one part of the game needs to agree on.

export const VO2MAX = 50; // your fitness, the same in every race
export const STATIONS = [5, 10, 15, 20, 25, 30, 35, 40].map((km) => km * 1000);
export const SIDES = STATIONS.map((_, k) => (k % 2 ? -1 : 1)); // which side each table is on, 1 for right
