// Four made-up courses. Heights are in meters over a marathon; a half marathon
// uses the same shape at half the height, so the hills are just as steep.

import { buildCourse, STEPS, throughKnots } from '../core/course.js';

export const DISTANCES = [
  { id: 'marathon', name: 'Marathon', meters: 42195 },
  { id: 'half', name: 'Half Marathon', meters: 21097.5 },
];

const SHAPES = [
  {
    id: 'rolling',
    name: 'Rolling Hills',
    heights: [
      [0, 30], [0.07, 74], [0.14, 22], [0.23, 92], [0.31, 34], [0.4, 104], [0.48, 40],
      [0.57, 112], [0.65, 44], [0.74, 116], [0.82, 48], [0.91, 98], [1, 40],
    ],
    path: [[0, 0.1], [0.12, 0.62], [0.28, 0.3], [0.45, 0.78], [0.6, 0.28], [0.78, 0.7], [1, 0.32]],
  },
  {
    id: 'climb',
    name: 'Big Climb Late',
    heights: [
      [0, 22], [0.16, 14], [0.34, 26], [0.5, 16], [0.62, 24], [0.69, 40], [0.84, 262], [0.88, 272], [1, 214],
    ],
    path: [[0, 0.5], [0.18, 0.38], [0.38, 0.56], [0.58, 0.44], [0.72, 0.58], [0.86, 0.4], [1, 0.52]],
  },
  {
    id: 'downhill',
    name: 'Net Downhill',
    heights: [
      [0, 236], [0.07, 262], [0.2, 300], [0.26, 296], [0.42, 200], [0.5, 206], [0.68, 104], [0.76, 112], [0.92, 26], [1, 18],
    ],
    path: [[0, 0.56], [0.15, 0.44], [0.32, 0.58], [0.5, 0.42], [0.68, 0.56], [0.85, 0.4], [1, 0.48]],
  },
  {
    id: 'flat',
    name: 'Flat And Fast',
    heights: [[0, 12], [0.18, 17], [0.36, 10], [0.55, 16], [0.72, 9], [0.88, 15], [1, 11]],
    path: [[0, 0.46], [0.16, 0.53], [0.36, 0.45], [0.56, 0.54], [0.76, 0.45], [0.9, 0.52], [1, 0.48]],
  },
];

export const COURSES = SHAPES.map(({ id, name }) => ({ id, name }));

/** A course from heights at a few places along it, and the line it takes. */
export function fromShape({ id, name, heights, path }, meters = DISTANCES[0].meters) {
  const scale = meters / DISTANCES[0].meters;
  const at = Array.from({ length: STEPS + 1 }, (_, k) => k / STEPS);
  return buildCourse({
    id,
    name,
    length: meters,
    elevation: at.map((t) => throughKnots(heights, t) * scale),
    // Bends are kept gentle where they could be mistaken for hills.
    path: at.map((t) => ({ x: t * 3.4, y: throughKnots(path, t) })),
  });
}

export const shapeOf = (id) => SHAPES.find((s) => s.id === id);

export const madeUpCourse = (courseId, distanceId) => fromShape(shapeOf(courseId), DISTANCES.find((d) => d.id === distanceId).meters);
