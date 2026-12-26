// Plays the song: warm keys, a round bass, a soft drum or two. It is drawn section by
// section ahead of time into one long loop, with the drums on their own so they can
// drop out when things get hard.

import { BARS, BEATS, SECTIONS, TEMPO, bassOf, swung, voicings } from '../content/song.js';
import { chance, fold, render } from './render.js';

export const MUSIC_RATE = 24000;
const BEAT = Math.round((MUSIC_RATE * 60) / TEMPO); // samples, a whole number, so loops never drift apart
export const SECTION = BEAT * BEATS * BARS;
const TAIL = MUSIC_RATE * 4;
const beatAt = (bar, beat) => ((bar * BEATS + swung(beat)) * BEAT) / MUSIC_RATE;
const hertz = (note) => 440 * 2 ** ((note - 69) / 12);

/** An electric piano: a sine with a softer one bending it, so it chimes and then rounds off. */
function key(audio, out, wow, { note, at, long, level, pan = 0 }) {
  const f = hertz(note);
  const tone = audio.createOscillator();
  tone.frequency.value = f;
  const bend = audio.createOscillator();
  bend.frequency.value = f;
  const much = audio.createGain();
  much.gain.setValueAtTime(f * 1.1, at);
  much.gain.exponentialRampToValueAtTime(f * 0.08, at + 0.7);
  bend.connect(much).connect(tone.frequency);
  wow.connect(tone.detune);
  wow.connect(bend.detune);
  const loud = audio.createGain();
  loud.gain.setValueAtTime(0, at);
  loud.gain.linearRampToValueAtTime(level, at + 0.012);
  loud.gain.exponentialRampToValueAtTime(level * 0.42, at + 0.5);
  loud.gain.exponentialRampToValueAtTime(level * 0.2, at + long);
  loud.gain.exponentialRampToValueAtTime(level * 0.001, at + long + 0.5);
  const side = audio.createStereoPanner();
  side.pan.value = pan;
  tone.connect(loud).connect(side).connect(out);
  for (const source of [tone, bend]) {
    source.start(at);
    source.stop(at + long + 0.55);
  }
}

function bass(audio, out, { note, at, long, level }) {
  const loud = audio.createGain();
  loud.gain.setValueAtTime(0, at);
  loud.gain.linearRampToValueAtTime(level, at + 0.025);
  loud.gain.exponentialRampToValueAtTime(level * 0.5, at + long * 0.8);
  loud.gain.linearRampToValueAtTime(0, at + long);
  // The octave above lets small speakers hint at the note.
  [[1, 1], [2, 0.3]].forEach(([times, much]) => {
    const tone = audio.createOscillator();
    tone.frequency.value = hertz(note) * times;
    const part = audio.createGain();
    part.gain.value = much;
    tone.connect(part).connect(loud);
    tone.start(at);
    tone.stop(at + long + 0.02);
  });
  loud.connect(out);
}

function section(audio, out, n, voiced) {
  const { chords, hits, melody } = SECTIONS[n];
  const roll = chance(40 + n);
  const seconds = SECTION / MUSIC_RATE;

  const warm = audio.createBiquadFilter();
  warm.type = 'lowpass';
  warm.frequency.value = 2400;
  warm.Q.value = 0.4;
  const tremble = audio.createGain();
  tremble.gain.value = 0.9;
  const slow = audio.createOscillator();
  slow.frequency.value = 96 / seconds; // whole turns, so sections join
  const by = audio.createGain();
  by.gain.value = 0.09;
  slow.connect(by).connect(tremble.gain);
  warm.connect(tremble).connect(out);
  // A tape that does not run quite true.
  const drift = audio.createOscillator();
  drift.frequency.value = 12 / seconds;
  const wow = audio.createGain();
  wow.gain.value = 4.5;
  drift.connect(wow);
  slow.start(0);
  drift.start(0);

  chords.forEach((name, bar) => {
    hits.forEach((beat, h) => {
      const until = (hits[h + 1] ?? 4) - beat;
      const at = beatAt(bar, beat) + 0.004;
      const long = (until * BEAT) / MUSIC_RATE - 0.08;
      voiced[bar].forEach((note, k) => key(audio, warm, wow, { note, at: at + k * (0.012 + roll() * 0.008), long, level: (h ? 0.045 : 0.062) * (0.88 + roll() * 0.2), pan: (k - 1.5) * 0.22 }));
    });
    const root = bassOf(name);
    bass(audio, out, { note: root, at: beatAt(bar, 0) + 0.004, long: 1.05, level: 0.17 });
    bass(audio, out, { note: root, at: beatAt(bar, 2.5), long: 0.62, level: 0.12 });
    if (bar % 4 === 3) bass(audio, out, { note: bassOf(chords[(bar + 1) % BARS]), at: beatAt(bar, 3.5), long: 0.24, level: 0.09 });
  });
  for (const [bar, beat, note, beats] of melody) {
    const at = beatAt(bar, beat) + 0.01 + roll() * 0.015;
    const long = (beats * BEAT) / MUSIC_RATE;
    key(audio, warm, wow, { note, at, long, level: 0.07, pan: 0.12 });
    key(audio, warm, wow, { note, at: at + (BEAT * 0.75) / MUSIC_RATE, long, level: 0.016, pan: -0.4 });
  }
}

/** Kick, rim and a tick of metal. No noise in any of them. */
function drums(audio, out) {
  const roll = chance(77);
  const hit = (type, from, to, at, long, level, pan = 0) => {
    const skin = audio.createOscillator();
    skin.type = type;
    skin.frequency.setValueAtTime(from, at);
    skin.frequency.exponentialRampToValueAtTime(to, at + long * 0.5);
    const loud = audio.createGain();
    loud.gain.setValueAtTime(0, at);
    loud.gain.linearRampToValueAtTime(level, at + 0.003);
    loud.gain.exponentialRampToValueAtTime(level * 0.002, at + long);
    const side = audio.createStereoPanner();
    side.pan.value = pan;
    skin.connect(loud).connect(side).connect(out);
    skin.start(at);
    skin.stop(at + long + 0.01);
  };
  for (let bar = 0; bar < BARS; bar++) {
    for (const beat of bar % 2 ? [0, 2.5] : [0, 1.5, 2.5]) hit('sine', 118, 46, beatAt(bar, beat) + 0.002, 0.26, beat ? 0.17 : 0.24);
    for (const beat of [1, 3]) {
      const at = beatAt(bar, beat) + 0.012; // a hair late
      hit('triangle', 430, 205, at, 0.09, 0.085, 0.1);
      hit('sine', 1650, 1480, at, 0.035, 0.022, 0.1);
    }
    for (let beat = 0; beat < 4; beat += 0.5) {
      if (roll() < 0.12) continue;
      const at = beatAt(bar, beat) + 0.002 + roll() * 0.006;
      for (const tone of [5180, 6730]) hit('sine', tone, tone * 0.99, at, 0.03, (beat % 1 ? 0.0045 : 0.007) * (0.7 + roll() * 0.5), -0.25);
    }
  }
}

/** @returns the song without drums, and eight bars of drums. Both loop. */
export async function song() {
  const voiced = voicings();
  const whole = SECTION * SECTIONS.length;
  const keys = [new Float32Array(whole), new Float32Array(whole)];
  for (let n = 0; n < SECTIONS.length; n++) {
    const drawn = await render(SECTION, TAIL, (audio, out) => section(audio, out, n, voiced[n]), MUSIC_RATE);
    drawn.forEach((data, side) => {
      for (let k = 0; k < data.length; k++) keys[side][(n * SECTION + k) % whole] += data[k];
    });
  }
  return { keys, drums: fold(await render(SECTION, MUSIC_RATE, drums, MUSIC_RATE), SECTION) };
}
