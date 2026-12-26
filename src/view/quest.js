// The challenge cards, and the panel over the stage while one is on.

import { CHALLENGES } from '../content/challenges.js';
import { $, make } from './dom.js';

const KEY = 'negative-split-done';

function readDone() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return new Set(Array.isArray(saved) ? saved.filter((id) => CHALLENGES.some((c) => c.id === id)) : []);
  } catch {
    return new Set();
  }
}

export class Quest {
  /** @param {{onStart: (challenge: object) => void, onLeave: () => void}} on */
  constructor(on) {
    this.on = on;
    this.done = readDone();
    this.current = null;
    this.cards = new Map(CHALLENGES.map((challenge, k) => {
      const card = make('li', 'card quest');
      const start = make('button', 'pill', 'Start');
      start.type = 'button';
      start.setAttribute('aria-label', `Start: ${challenge.title}`);
      start.addEventListener('click', () => this.start(challenge));
      const mark = make('span', 'number', String(k + 1));
      card.append(mark, make('h3', '', challenge.title), make('p', '', challenge.text), start);
      $('quests').append(card);
      return [challenge.id, { card, start }];
    }));
    $('quest-again').addEventListener('click', () => this.start(this.current));
    $('quest-leave').addEventListener('click', () => this.leave());
    $('quest-next').addEventListener('click', () => {
      const next = this.next();
      if (next) this.start(next);
      else this.leave();
    });
    this.#paint();
  }

  start(challenge) {
    this.current = challenge;
    this.won = false;
    $('quest-title').textContent = challenge.title;
    $('quest-text').textContent = challenge.text;
    $('quest-hint').textContent = challenge.hint;
    this.#paint();
    this.on.onStart(challenge);
  }

  leave() {
    this.current = null;
    this.#paint();
    this.on.onLeave();
  }

  /** The first challenge after this one that is not done yet, wrapping around. */
  next() {
    const from = CHALLENGES.indexOf(this.current);
    return [...CHALLENGES.slice(from + 1), ...CHALLENGES.slice(0, from)].find((c) => !this.done.has(c.id));
  }

  /** Look at the latest race. Once won, a challenge stays won. */
  check(now) {
    if (!this.current || this.won) return;
    $('quest-status').textContent = this.current.status(now);
    if (!this.current.won(now)) return;
    this.won = true;
    this.done.add(this.current.id);
    try {
      localStorage.setItem(KEY, JSON.stringify([...this.done]));
    } catch { /* private windows may refuse; the page works without it */ }
    $('quest-title').textContent = 'You Got It';
    $('quest-text').textContent = this.current.lesson;
    $('quest-next').textContent = this.next() ? 'Next Challenge' : 'Free Play';
    this.#paint();
    $('quest-next').focus({ preventScroll: true });
    $('quest').scrollIntoView({ block: 'nearest' }); // on a phone the plan is a screen below
  }

  #paint() {
    const on = Boolean(this.current);
    $('intro').hidden = on;
    $('quest').hidden = !on;
    $('quest').classList.toggle('won', on && this.won);
    $('quest-next').hidden = !this.won;
    $('quest-hint').hidden = this.won;
    $('quest-status').hidden = this.won;
    for (const [id, { card, start }] of this.cards) {
      card.classList.toggle('done', this.done.has(id));
      start.textContent = this.done.has(id) ? 'Play Again' : 'Start';
    }
  }
}
