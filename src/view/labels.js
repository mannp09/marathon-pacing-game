// Name tags that float over the runners and step aside for each other.

import { make } from './dom.js';

const ROW = 24;

export class Labels {
  constructor(box, runners) {
    this.tags = new Map(runners.map(({ id, name, color }) => {
      const tag = make('div', 'tag');
      const text = make('b', '', name);
      text.style.color = color;
      const stem = make('i');
      stem.style.backgroundColor = color;
      tag.append(text, stem);
      box.append(tag);
      return [id, { tag, stem, width: 0 }];
    }));
  }

  /**
   * @param {{id: string, x: number, y: number}[]} heads  pixels on the stage
   * @param {{left: number, right: number, top: number, bottom: number}[]} panels  what lies over the stage
   */
  place(heads, width, panels = []) {
    const shown = new Set(heads.map((h) => h.id));
    for (const [id, { tag }] of this.tags) tag.hidden = !shown.has(id);
    const placed = [];
    for (const { id, x, y } of [...heads].sort((a, b) => b.y - a.y)) {
      const label = this.tags.get(id);
      label.width ||= label.tag.offsetWidth;
      const half = label.width / 2;
      const left = Math.max(4, Math.min(width - label.width - 4, x - half));
      let top = y - 34;
      for (const other of [...placed].sort((a, b) => b.top - a.top)) {
        const apart = left > other.left + other.width + 4 || left + label.width + 4 < other.left;
        if (!apart && Math.abs(top - other.top) < ROW) top = other.top - ROW;
      }
      placed.push({ left, top, width: label.width });
      // A name half under a panel reads worse than none.
      const covered = panels.some((p) => left < p.right && left + label.width > p.left && top < p.bottom && top + 22 > p.top);
      label.tag.style.visibility = covered ? 'hidden' : '';
      label.tag.style.transform = `translate(${left}px, ${top}px)`;
      label.stem.style.height = `${Math.max(0, y - top - 22)}px`;
      label.stem.style.left = `${Math.max(6, Math.min(label.width - 6, x - left))}px`;
    }
  }
}
