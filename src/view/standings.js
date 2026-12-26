// The small table over the stage: who is where, how fast, and how full.

import { RUNNERS } from '../content/runners.js';
import { gap, pace } from '../core/units.js';
import { make } from './dom.js';

export class Standings {
  /** @param {{onFollow: (id: string) => void, onToggle: (id: string) => void}} on */
  constructor(box, on) {
    this.rows = new Map(RUNNERS.map(({ id, name, color }) => {
      const row = make('div', 'runner');
      const show = make('button', 'show');
      show.type = 'button';
      show.style.color = color;
      show.disabled = id === 'you';
      show.addEventListener('click', () => on.onToggle(id));
      const open = make('button', 'open');
      open.type = 'button';
      const parts = { name: make('b', 'name', name), pace: make('span', 'pace'), gap: make('span', 'gap'), tank: make('span', 'tank') };
      parts.level = make('i');
      parts.level.style.backgroundColor = color;
      parts.tank.append(parts.level);
      open.append(...['name', 'pace', 'gap', 'tank'].map((key) => parts[key]));
      open.addEventListener('click', () => on.onFollow(id));
      row.append(show, open);
      box.append(row);
      return [id, { row, show, open, name, ...parts }];
    }));
  }

  /** @param {Map<string, object>} moments  from snapshot(), for the runners on show */
  update(moments, races, unit, follow) {
    const lead = Math.max(...[...moments.values()].map((m) => m.meters));
    const best = Math.min(...[...moments.keys()].map((id) => races[id].finish));
    for (const [id, row] of this.rows) {
      const now = moments.get(id);
      row.row.classList.toggle('off', !now);
      row.show.setAttribute('aria-pressed', Boolean(now));
      row.show.setAttribute('aria-label', now ? `Hide ${row.name.textContent}` : `Show ${row.name.textContent}`);
      row.open.disabled = !now;
      row.open.setAttribute('aria-pressed', follow === id);
      if (!now) {
        row.pace.textContent = 'Hidden';
        row.gap.textContent = '';
        row.level.style.transform = 'scaleX(0)';
        continue;
      }
      row.pace.textContent = now.done ? 'Finished' : `${pace(now.pace, unit)} /${unit.short}`;
      const behind = now.done ? races[id].finish - best : (lead - now.meters) * now.pace;
      row.gap.textContent = Math.round(behind) < 1 ? (now.done ? 'First' : 'Lead') : `+${gap(behind)}`;
      row.gap.classList.toggle('dry', now.walled);
      if (!now.done && now.walled) row.gap.textContent = 'Empty';
      row.level.style.transform = `scaleX(${now.fuel})`;
      row.tank.classList.toggle('low', now.fuel < 0.12);
      row.open.setAttribute('aria-label', `Follow ${row.name.textContent}. ${row.pace.textContent}, ${row.gap.textContent}, fuel ${Math.round(now.fuel * 100)}%`);
    }
  }
}
