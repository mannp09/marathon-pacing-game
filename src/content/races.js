// The six races. `field` holds the finish times of the runners to beat, in minutes,
// fastest first: the first three are the medals. test/races.test.js shows that a
// steady runner can win every one of them.

import { shapeOf } from './courses.js';

/** Names and habits. `start` and `end` say how hard they go at each end of the race. */
export const RIVALS = [
  { name: 'Amara', bib: 7, start: 1, end: 1 },
  { name: 'Otto', bib: 12, start: 0.98, end: 1.03 },
  { name: 'Juno', bib: 21, start: 1.02, end: 0.99 },
  { name: 'Reza', bib: 34, start: 1, end: 1 },
  { name: 'Lin', bib: 8, start: 0.97, end: 1.04 },
  { name: 'Bo', bib: 45, start: 1.24, end: 0.8 },
  { name: 'Inez', bib: 53, start: 1.02, end: 0.98 },
  { name: 'Tariq', bib: 66, start: 1, end: 1 },
  { name: 'Suki', bib: 72, start: 1.2, end: 0.82 },
  { name: 'Milo', bib: 88, start: 0.99, end: 1.01 },
  { name: 'Freya', bib: 90, start: 1.28, end: 0.76 },
];

const minutes = (list) => list.map((m) => Math.round(m * 60));

export const RACES = [
  {
    id: 'flat',
    name: 'City Lights',
    twist: 'Flat and fast',
    text: 'No hills to hide behind. Find one effort and hold it.',
    look: 'city',
    course: shapeOf('flat'),
    field: minutes([190.5, 193, 196, 198.5, 201.5, 204.5, 208.5, 213.5, 218.5, 224.5, 230.5]),
  },
  {
    id: 'rolling',
    name: 'Rolling Hills',
    twist: 'Six climbs',
    text: 'Climbs push you into the red. Let go on the way up, push on the way down.',
    look: 'hills',
    course: shapeOf('rolling'),
    field: minutes([191, 193.5, 196.5, 199, 202, 205, 209, 214, 219, 225, 231]),
  },
  {
    id: 'coast',
    name: 'Headwind Coast',
    twist: 'Wind all the way',
    text: 'Alone, the wind takes about one step in eleven. Behind someone, you barely feel it.',
    look: 'coast',
    wind: 1,
    course: {
      id: 'coast', name: 'Headwind Coast',
      heights: [[0, 8], [0.12, 26], [0.25, 10], [0.4, 34], [0.55, 12], [0.7, 30], [0.85, 9], [1, 14]],
      path: [[0, 0.3], [0.2, 0.62], [0.4, 0.34], [0.6, 0.66], [0.8, 0.36], [1, 0.6]],
    },
    field: minutes([202.5, 205, 208, 210.5, 213.5, 216.5, 220.5, 225.5, 230.5, 236.5, 242.5]),
  },
  {
    id: 'desert',
    name: 'Desert Heat',
    twist: 'Hotter every hour',
    text: 'Heat burns fuel faster. Every cup you catch cools you down.',
    look: 'desert',
    heat: 1,
    course: {
      id: 'desert', name: 'Desert Heat',
      heights: [[0, 60], [0.18, 96], [0.35, 58], [0.5, 80], [0.66, 40], [0.82, 72], [1, 30]],
      path: [[0, 0.5], [0.25, 0.72], [0.5, 0.4], [0.75, 0.62], [1, 0.42]],
    },
    field: minutes([195, 197.5, 200.5, 203, 206, 209, 213, 218, 223, 229, 235]),
  },
  {
    id: 'climb',
    name: 'Big Climb Late',
    twist: 'A mountain at 29 km',
    text: 'Save something. The race starts where the road goes up.',
    look: 'alps',
    course: shapeOf('climb'),
    field: minutes([195.5, 198, 201, 203.5, 206.5, 209.5, 213.5, 218.5, 223.5, 229.5, 235.5]),
  },
  {
    id: 'big',
    name: 'The Big One',
    twist: 'Hills, wind and the best field',
    text: 'Everything at once, against the fastest runners there are.',
    look: 'finale',
    wind: 0.55,
    heat: 0.8,
    course: {
      id: 'big', name: 'The Big One',
      heights: [[0, 20], [0.08, 88], [0.17, 26], [0.3, 70], [0.42, 20], [0.55, 40], [0.63, 34], [0.74, 150], [0.8, 128], [0.88, 172], [1, 96]],
      path: [[0, 0.24], [0.14, 0.66], [0.32, 0.36], [0.5, 0.7], [0.68, 0.3], [0.84, 0.64], [1, 0.4]],
    },
    field: minutes([196.6, 199.2, 202.5, 205.5, 208.5, 211.5, 215.5, 220.5, 225.5, 231.5, 237.5]),
  },
];
