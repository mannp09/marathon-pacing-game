import { buildCourse, STEPS } from '../src/core/course.js';

/** A straight course with one steady grade. */
export function ramp(grade, length = 42195) {
  const cuts = Array.from({ length: STEPS + 1 }, (_, k) => k / STEPS);
  return buildCourse({
    id: 'ramp', name: 'Ramp', length,
    elevation: cuts.map((t) => t * length * grade),
    path: cuts.map((t) => ({ x: t, y: 0 })),
  });
}

export const flat = (length) => ramp(0, length);
export const FOUR_GELS = [0.2, 0.4, 0.6, 0.8];

export function near(actual, expected, within, what = 'value') {
  if (Math.abs(actual - expected) > within) throw new Error(`${what}: ${actual} is not within ${within} of ${expected}`);
}

/** Just enough of a parsed XML document for the GPX reader: attributes, children and text. */
export function fakeDocument(xml) {
  const elements = (text, name) => [...text.matchAll(new RegExp(`<(?:\\w+:)?${name}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, 'g'))].map(([, attributes, inner = '']) => ({
    getAttribute: (key) => new RegExp(`\\b${key}="([^"]*)"`).exec(attributes)?.[1] ?? null,
    getElementsByTagNameNS: (_, child) => elements(inner, child),
    textContent: inner,
  }));
  return { getElementsByTagNameNS: (_, name) => elements(xml, name) };
}
