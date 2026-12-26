// A crowd made of people. Every voice is a buzzing throat shaped by a mouth: a pulse
// that slides in pitch, through a few narrow filters that sit where a vowel puts them.

import { chance, fold, RATE, render } from './render.js';

// Where the mouth resonates for each vowel, in Hz, for a man.
const VOWELS = {
  oo: [320, 800, 2240],
  oh: [480, 850, 2400],
  ah: [740, 1150, 2500],
  eh: [560, 1750, 2480],
  ee: [300, 2150, 2850],
};
const LOUD = [0.7, 1.15, 0.95]; // a shout is brighter than speech
const NARROW = [5, 8, 10];

// Pitch in Hz, and how much smaller the mouth is than a man's.
const PEOPLE = [
  { pitch: [150, 235], mouth: 1 },
  { pitch: [265, 400], mouth: 1.17 },
  { pitch: [260, 420], mouth: 1.17 },
  { pitch: [390, 540], mouth: 1.34 },
];

// Each call: the vowels it moves through, the pitch along the way, and how long it takes.
const CALLS = {
  woo: { mouth: ['oo', 'oo', 'oh'], pitch: [0.85, 1.35, 0.8], long: [0.7, 1.3] },
  yeah: { mouth: ['ee', 'eh', 'ah'], pitch: [1.05, 1.2, 0.8], long: [0.5, 0.9] },
  hey: { mouth: ['eh', 'eh', 'ee'], pitch: [1, 1.18, 0.95], long: [0.28, 0.42] },
  aah: { mouth: ['ah', 'ah', 'ah'], pitch: [0.95, 1.12, 0.9], long: [0.9, 1.7] },
  go: { mouth: ['oh', 'oh', 'oo'], pitch: [1.1, 1.05, 0.88], long: [0.24, 0.3] },
};

const ramp = (param, values, at, long) => {
  param.setValueAtTime(values[0], at);
  param.linearRampToValueAtTime(values[1], at + long * 0.35);
  param.linearRampToValueAtTime(values[2], at + long);
};

/** One person calling once. */
function voice(audio, out, { call, at, who, roll, level, pan, far }) {
  const { mouth, pitch, long: [short, slow] } = CALLS[call];
  const long = short + roll() * (slow - short);
  const base = who.pitch[0] + roll() * (who.pitch[1] - who.pitch[0]);

  const throat = audio.createOscillator();
  throat.type = 'sawtooth';
  ramp(throat.frequency, pitch.map((p) => base * p), at, long);
  const shiver = audio.createOscillator();
  shiver.frequency.value = 4.6 + roll() * 1.8;
  const depth = audio.createGain();
  depth.gain.value = base * (0.012 + roll() * 0.016);
  shiver.connect(depth).connect(throat.frequency);

  // Soft at both ends, and never quite even in the middle.
  const breath = audio.createGain();
  const rise = 0.04 + roll() * 0.05;
  breath.gain.setValueAtTime(0, at);
  breath.gain.linearRampToValueAtTime(level, at + rise);
  breath.gain.linearRampToValueAtTime(level * (0.65 + roll() * 0.3), at + long * 0.6);
  breath.gain.linearRampToValueAtTime(0, at + long);

  // Air takes the edge off a voice that is further away.
  const air = audio.createBiquadFilter();
  air.type = 'lowpass';
  air.frequency.value = 5200 - far * 3200;
  const side = audio.createStereoPanner();
  side.pan.value = pan;
  for (let k = 0; k < 3; k++) {
    const shape = audio.createBiquadFilter();
    shape.type = 'bandpass';
    shape.Q.value = NARROW[k];
    ramp(shape.frequency, mouth.map((vowel) => VOWELS[vowel][k] * who.mouth), at, long);
    const loud = audio.createGain();
    loud.gain.value = LOUD[k];
    throat.connect(shape).connect(loud).connect(breath);
  }
  // Almost none of a shout is in its lowest hum.
  const thin = audio.createBiquadFilter();
  thin.type = 'highpass';
  thin.frequency.value = 380;
  breath.connect(thin).connect(air).connect(side).connect(out);
  for (const source of [throat, shiver]) {
    source.start(at);
    source.stop(at + long + 0.05);
  }
}

/** Two hands: a few very short knocks close together, each ringing like a small hollow. */
function clap(audio, out, { at, tone, level, pan }) {
  const side = audio.createStereoPanner();
  side.pan.value = pan;
  side.connect(out);
  [0, 0.007, 0.016].forEach((late, k) => {
    const knock = audio.createOscillator();
    knock.type = 'triangle';
    knock.frequency.setValueAtTime(tone * 1.7, at + late);
    knock.frequency.exponentialRampToValueAtTime(tone, at + late + 0.012);
    const loud = audio.createGain();
    const long = k === 2 ? 0.05 : 0.012;
    loud.gain.setValueAtTime(0, at + late);
    loud.gain.linearRampToValueAtTime(level * (k === 2 ? 1 : 0.6), at + late + 0.001);
    loud.gain.exponentialRampToValueAtTime(level * 0.004, at + late + long);
    knock.connect(loud).connect(side);
    knock.start(at + late);
    knock.stop(at + late + long + 0.01);
  });
}

function whistle(audio, out, { at, level, pan }) {
  const lips = audio.createOscillator();
  lips.frequency.setValueAtTime(1500, at);
  lips.frequency.exponentialRampToValueAtTime(2300, at + 0.16);
  lips.frequency.setValueAtTime(1700, at + 0.26);
  lips.frequency.exponentialRampToValueAtTime(2500, at + 0.4);
  lips.frequency.exponentialRampToValueAtTime(1500, at + 0.72);
  const loud = audio.createGain();
  loud.gain.setValueAtTime(0, at);
  for (const [t, v] of [[0.03, 1], [0.18, 0.8], [0.21, 0], [0.25, 0], [0.29, 1], [0.6, 0.7], [0.74, 0]]) loud.gain.linearRampToValueAtTime(level * v, at + t);
  const side = audio.createStereoPanner();
  side.pan.value = pan;
  lips.connect(loud).connect(side).connect(out);
  lips.start(at);
  lips.stop(at + 0.8);
}

function cowbell(audio, out, { at, level, pan }) {
  const loud = audio.createGain();
  loud.gain.setValueAtTime(level, at);
  loud.gain.exponentialRampToValueAtTime(level * 0.002, at + 0.3);
  const side = audio.createStereoPanner();
  side.pan.value = pan;
  for (const tone of [562, 845]) {
    const metal = audio.createOscillator();
    metal.type = 'triangle';
    metal.frequency.value = tone;
    metal.connect(loud);
    metal.start(at);
    metal.stop(at + 0.32);
  }
  loud.connect(side).connect(out);
}

const pick = (roll, list) => list[Math.floor(roll() * list.length)];

function people(audio, out, { seconds, voices, clappers, together, seed, extras }) {
  const roll = chance(seed);
  // Cheering comes in small waves, as one person sets off the next.
  const waves = Array.from({ length: Math.ceil(voices / 7) }, (_, k) => ((k + roll()) / Math.ceil(voices / 7)) * seconds);
  for (let k = 0; k < voices; k++) {
    const far = roll();
    const who = pick(roll, PEOPLE);
    const at = roll() < 0.8 ? Math.min(seconds - 0.03, pick(roll, waves) + roll() * 0.3) : 0.02 + ((k + roll()) / voices) * (seconds - 0.05);
    const pan = roll() * 1.8 - 0.9;
    const level = 0.34 * (1 - far * 0.72);
    const call = pick(roll, ['woo', 'yeah', 'yeah', 'hey', 'aah', 'aah', 'go']);
    if (call !== 'go') voice(audio, out, { call, at, who, roll, level, pan, far });
    else for (let n = 0; n < 3; n++) voice(audio, out, { call, at: at + n * 0.38, who, roll, level, pan, far });
  }
  for (let k = 0; k < clappers; k++) {
    const each = 0.36 + roll() * 0.14;
    const pan = roll() * 1.8 - 0.9;
    const tone = 750 + roll() * 700;
    const level = 0.1 + roll() * 0.14;
    // People stop and start.
    const from = roll() * seconds * 0.4;
    for (let at = from; at < from + seconds * 0.55; at += each * (0.9 + roll() * 0.2)) clap(audio, out, { at, tone: tone * (0.94 + roll() * 0.12), level: level * (0.7 + roll() * 0.4), pan });
  }
  for (let k = 0; k < together; k++) for (let at = 0.1; at < seconds - 0.1; at += 0.5) clap(audio, out, { at: at + roll() * 0.035, tone: 800 + k * 90, level: 0.13, pan: k * 0.3 - 0.4 });
  if (extras) {
    whistle(audio, out, { at: seconds * 0.3, level: 0.05, pan: -0.5 });
    for (let n = 0; n < 6; n++) cowbell(audio, out, { at: seconds * 0.62 + n * 0.21, level: 0.05, pan: 0.6 });
  }
}

const TAIL = 2 * RATE;

/** A loop of a crowd. */
async function loop(options) {
  const length = Math.round(options.seconds * RATE);
  return fold(await render(length, TAIL, (audio, out) => people(audio, out, options)), length);
}

/** A full crowd. */
export const full = () => loop({ seconds: 9, voices: 46, clappers: 10, together: 4, seed: 11, extras: true });

/** A handful of people. */
export const few = () => loop({ seconds: 8, voices: 11, clappers: 2, together: 0, seed: 23, extras: false });

/** One burst of cheering. */
export const burst = () => render(Math.round(2.4 * RATE), 0, (audio, out) => {
  const roll = chance(5);
  for (let k = 0; k < 22; k++) voice(audio, out, { call: pick(roll, ['woo', 'yeah', 'aah', 'woo']), at: 0.02 + roll() ** 1.6 * 0.8, who: pick(roll, PEOPLE), roll, level: 0.2, pan: roll() * 1.6 - 0.8, far: roll() * 0.6 });
});

/** Wind as a low, wandering howl. Tones that drift, with no hiss in them. */
export async function howl() {
  const seconds = 10;
  const length = seconds * RATE;
  return fold(await render(length, 0, (audio, out) => {
    [[172, 1, 1], [231, 2, 0.7], [297, 1, 0.5], [388, 3, 0.26]].forEach(([tone, cycles, level], k) => {
      const reed = audio.createOscillator();
      reed.frequency.value = Math.round(tone * seconds) / seconds; // whole waves in the loop, so it has no seam
      const loud = audio.createGain();
      loud.gain.value = level * 0.09;
      const gust = audio.createOscillator();
      gust.frequency.value = cycles / seconds;
      const swell = audio.createGain();
      swell.gain.value = level * 0.08;
      gust.connect(swell).connect(loud.gain);
      const wander = audio.createOscillator();
      wander.frequency.value = (k + 2) / seconds;
      const by = audio.createGain();
      by.gain.value = tone * 0.05;
      wander.connect(by).connect(reed.frequency);
      const side = audio.createStereoPanner();
      side.pan.value = k % 2 ? 0.5 : -0.5;
      reed.connect(loud).connect(side).connect(out);
      for (const source of [reed, gust, wander]) source.start(0);
    });
  }), length);
}
