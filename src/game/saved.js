// Best runs, kept in this browser only. Whatever is read back is checked.

import { RACES } from '../content/races.js';

const KEY = 'marathon-pacing-game';
export const POINTS = 96; // of the ghost

const isTime = (n) => Number.isFinite(n) && n > 3600 && n < 40_000;

function clean(run) {
  if (!run || !isTime(run.time) || !Number.isInteger(run.place) || run.place < 1 || run.place > 12) return null;
  const ghost = Array.isArray(run.ghost) && run.ghost.length === POINTS + 1 && run.ghost.every((t, k) => Number.isFinite(t) && (k === 0 || t >= run.ghost[k - 1])) ? run.ghost : null;
  return { time: run.time, place: run.place, ghost };
}

/** @param store  where to look. Even asking for the browser's own storage can throw. */
export function recall(store) {
  const saved = { best: {}, taught: false, steered: false, music: true, effects: true, tilt: true };
  try {
    const found = JSON.parse((store ?? globalThis.localStorage).getItem(KEY)) ?? {};
    for (const { id } of RACES) {
      const run = clean(found.best?.[id]);
      if (run) saved.best[id] = run;
    }
    saved.taught = found.taught === true;
    saved.steered = found.steered === true;
    for (const what of ['music', 'effects']) saved[what] = found[what] !== false && found.sound !== false; // `sound` was one switch once
    saved.tilt = found.tilt !== false;
  } catch {
    // Nothing saved, or not allowed to look.
  }
  return saved;
}

export function remember(saved, store) {
  try {
    (store ?? globalThis.localStorage).setItem(KEY, JSON.stringify(saved));
  } catch {
    // Private windows may refuse. The game works without it.
  }
}

/** Keep a finished race if it is the best so far. @returns {{first: boolean, gained: number|null}} seconds taken off the old best */
export function keep(saved, contest) {
  const { id } = contest.race;
  const old = saved.best[id];
  if (old && old.time <= contest.finish) return { first: false, gained: null };
  const { trace } = contest;
  const last = trace.length - 1;
  const ghost = Array.from({ length: POINTS + 1 }, (_, k) => {
    const at = (k / POINTS) * last;
    const n = Math.min(last - 1, Math.floor(at));
    return Math.round(trace[n] + (trace[n + 1] - trace[n]) * (at - n));
  });
  saved.best[id] = { time: contest.finish, place: contest.place, ghost };
  return { first: !old, gained: old ? old.time - contest.finish : null };
}
