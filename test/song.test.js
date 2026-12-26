import test from 'node:test';
import assert from 'node:assert/strict';
import { BARS, bassOf, BEATS, CHORDS, SCALE, SECTIONS, sectionSeconds, SWING, swung, TEMPO, TUNE, voicings } from '../src/content/song.js';

test('every note is in D major', () => {
  for (const { bass, tones } of Object.values(CHORDS)) for (const tone of [bass, ...tones]) assert.ok(SCALE.includes(tone));
  assert.ok(TUNE.every((tone) => SCALE.includes(tone)));
  for (const { melody } of SECTIONS) for (const [, , note] of melody) assert.ok(TUNE.includes(note % 12), String(note));
});

test('the tune fits its bars, stays in range, sings one note at a time, and leaves room', () => {
  for (const { name, melody } of SECTIONS) {
    let end = 0;
    for (const [bar, beat, note, long] of melody) {
      const at = bar * BEATS + beat;
      assert.ok(bar < BARS && beat < BEATS && at >= end - 1e-9 && at + long <= BARS * BEATS, name);
      assert.ok(note >= 69 && note <= 84);
      end = at + long;
    }
    assert.ok(melody.reduce((sum, [, , , long]) => sum + long, 0) < BARS * BEATS * 0.5, `${name} is too busy`);
  }
});

test('chords move by small steps, also across the seam of the loop', () => {
  const all = voicings().flat();
  for (const [k, chord] of all.entries()) {
    assert.equal(chord.length, 4);
    assert.ok(chord[0] >= 55 && chord[3] <= 74);
    const next = all[(k + 1) % all.length];
    assert.ok(chord.every((note, n) => Math.abs(note - next[n]) <= 7), `chord ${k}`);
  }
  for (const name of Object.keys(CHORDS)) assert.ok(bassOf(name) >= 28 && bassOf(name) < 40);
});

test('four different sections make a slow loop of a minute and a half to two', () => {
  assert.equal(SECTIONS.length, 4);
  assert.equal(new Set(SECTIONS.map(({ chords }) => chords.join())).size, 4);
  assert.equal(new Set(SECTIONS.map(({ melody }) => JSON.stringify(melody))).size, 4);
  assert.ok(SECTIONS.every(({ chords }) => chords.length === BARS && chords.every((name) => CHORDS[name])));
  assert.ok(TEMPO >= 72 && TEMPO <= 80 && SWING > 0.5 && SWING < 0.62);
  assert.ok(sectionSeconds * 4 > 90 && sectionSeconds * 4 < 120);
  assert.deepEqual([0, 0.5, 2.5, 3].map(swung), [0, SWING, 2 + SWING, 3]);
});
