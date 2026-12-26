// The whole setup as a short address, and back. Anything missing or out of
// bounds in an address is ignored and the default stays.

import { FASTEST, HANDLES, settle, SLOWEST } from './plan.js';

export const FITNESS = [40, 45, 50, 55, 60, 70];
export const MAX_GELS = 8;
export const RIVALS = ['even', 'negative', 'positive'];

const list = (values) => values.map((v) => Math.round(v * 1000)).join('.');

export function writeLink({ course, distance, vo2max, goal, plan, gels, unit, hidden }) {
  return new URLSearchParams({
    course,
    distance,
    vo2: vo2max,
    goal,
    plan: list(plan.shape),
    hills: plan.hills ? 1 : 0,
    gels: list(gels),
    unit,
    ...(hidden.length ? { hide: hidden.join('.') } : {}),
  }).toString();
}

/** Whole numbers split by dots, as thousandths, or null if anything is off. */
function readList(text, most) {
  if (text === '') return [];
  if (!text || !/^\d{1,4}(\.\d{1,4})*$/.test(text)) return null;
  const values = text.split('.').map((v) => Number(v) / 1000);
  return values.length <= most ? values : null;
}

/** @returns only the parts of the setup that the address states properly */
export function readLink(text, { courses, distances }) {
  const link = new URLSearchParams(text.slice(0, 600));
  const found = {};
  const pick = (key, name, allowed) => {
    if (allowed.includes(link.get(key))) found[name] = link.get(key);
  };
  pick('course', 'course', courses);
  pick('distance', 'distance', distances);
  pick('unit', 'unit', ['km', 'mi']);
  const vo2max = Number(link.get('vo2'));
  if (FITNESS.includes(vo2max)) found.vo2max = vo2max;
  const goal = Number(link.get('goal'));
  if (Number.isInteger(goal) && goal > 0 && goal < 200_000 && goal % 60 === 0) found.goal = goal;
  const shape = readList(link.get('plan'), HANDLES);
  if (shape?.length === HANDLES && shape.every((v) => v >= FASTEST / 1.5 && v <= SLOWEST * 1.5)) {
    found.plan = { shape: settle(shape), hills: link.get('hills') === '1' };
  }
  const gels = readList(link.get('gels'), MAX_GELS);
  if (gels?.every((v) => v <= 1)) found.gels = gels.sort((a, b) => a - b);
  const hidden = link.get('hide')?.split('.').filter((id) => RIVALS.includes(id));
  if (hidden) found.hidden = [...new Set(hidden)];
  return found;
}
