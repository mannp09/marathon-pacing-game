// The mixer. Two switches: effects (steps, cues, the crowd) and music. Every sound is
// made in code, and none of it plays until you have tapped or pressed something.

import { burst, few, full, howl } from './crowd.js';
import { MUSIC_RATE, song } from './music.js';
import { toBuffer } from './render.js';

const MUSIC = 0.5; // how loud the music is, under everything else
// Which switch needs it, its name, and how to make it.
const PIECES = [['effects', 'burst', burst], ['effects', 'full', full], ['effects', 'few', few], ['effects', 'howl', howl], ['music', 'song', song]];
const SCENES = {
  title: { drums: 0.7, open: 3000, loud: 0.8 },
  race: { drums: 0.9, open: 3400, loud: 1 },
  walled: { drums: 0.1, open: 700, loud: 0.75 },
  kick: { drums: 1.15, open: 7000, loud: 1.12 },
  result: { drums: 0.5, open: 3000, loud: 0.85 },
};

export class Sound {
  constructor({ music, effects }) {
    Object.assign(this, { music, effects, scene: 'title', held: false, drawn: new Map(), loops: {}, levels: {} });
  }

  /** Draw what is switched on while nobody is waiting for it, a piece at a time. */
  async prepare() {
    for (const [what, name, draw] of PIECES) {
      if (!this[what] || this.drawn.has(name) || this.loops[name]) continue;
      this.drawn.set(name, null); // under way
      try {
        this.drawn.set(name, await draw());
        this.#lay();
      } catch {
        // Too old for this. The cues still work.
      }
    }
  }

  /** Browsers allow sound only after a tap or a key, so this is called from those. */
  wake() {
    if (this.held || !(this.music || this.effects)) return;
    try {
      if (!this.audio) this.#build();
      if (this.audio.state !== 'running') this.audio.resume();
      this.#lay();
    } catch {
      this.audio = null; // no audio here, so play in silence
    }
  }

  #build() {
    const audio = new AudioContext();
    const guard = audio.createDynamicsCompressor(); // only there for the loudest moments
    Object.entries({ threshold: -9, knee: 6, ratio: 8, attack: 0.004, release: 0.18 }).forEach(([key, value]) => (guard[key].value = value));
    guard.connect(audio.destination);
    const bus = (value) => {
      const gain = audio.createGain();
      gain.gain.value = value;
      gain.connect(guard);
      return gain;
    };
    const lid = audio.createBiquadFilter();
    lid.type = 'lowpass';
    lid.frequency.value = SCENES.title.open;
    Object.assign(this, { audio, lid, cues: bus(this.effects ? 1 : 0), tape: bus(0) });
    lid.connect(this.tape);
  }

  /** Put on whatever has been drawn, once there are speakers to play it. */
  #lay() {
    const { audio } = this;
    if (!audio) return;
    const at = audio.currentTime + 0.05;
    const track = (name, channels, out, rate, gain = 0) => {
      const source = audio.createBufferSource();
      source.buffer = toBuffer(audio, channels, rate);
      source.loop = true;
      const level = audio.createGain();
      level.gain.value = gain;
      source.connect(level).connect(out);
      source.start(at);
      this.loops[name] = level.gain;
    };
    for (const [name, channels] of this.drawn) {
      if (!channels || this.loops[name]) continue;
      if (name === 'song') {
        track('song', channels.keys, this.lid, MUSIC_RATE, 1);
        track('drums', channels.drums, this.lid, MUSIC_RATE);
      } else if (name === 'burst') this.loops.burst = toBuffer(audio, channels);
      else track(name, channels, this.cues);
      this.drawn.set(name, null);
      this.set(this.scene, true);
    }
  }

  #slide(param, value, seconds = 0.4) {
    param.setTargetAtTime(value, this.audio.currentTime, seconds / 3);
  }

  /** Switch the music or the effects on or off. */
  turn(what, on) {
    this[what] = on;
    if (on) {
      this.wake();
      this.prepare();
    }
    if (!this.audio) return;
    if (what === 'effects') this.#slide(this.cues.gain, on ? 1 : 0, 0.1);
    this.set(this.scene, true);
    if (!this.music && !this.effects) this.audio.suspend();
  }

  /** What is happening decides how the music sounds. */
  set(scene, anyway = false) {
    if (scene === this.scene && !anyway) return;
    this.scene = scene;
    if (scene !== 'race' && scene !== 'walled' && scene !== 'kick') this.air(0, 0);
    if (!this.audio) return;
    const { drums, open, loud } = SCENES[scene];
    this.#slide(this.tape.gain, this.music ? MUSIC * loud : 0, this.music ? 1.5 : 0.1);
    this.#slide(this.lid.frequency, open, 1.5);
    if (this.loops.drums) this.#slide(this.loops.drums, drums, 1.5);
  }

  /** While paused or out of sight there is no sound at all, whatever is tapped. */
  hold(on) {
    this.held = on;
    if (on) this.audio?.suspend();
    else if (this.audio) this.wake();
  }

  /** @param {number} cheer  0 on an empty road to 1 in the thick of it  @param {number} wind  0 to 1 */
  air(cheer, wind) {
    if (!this.audio) return;
    const levels = { full: 1.3 * Math.max(0, cheer - 0.12) ** 1.4, few: cheer > 0.02 ? 0.7 : 0, howl: wind * 0.22 };
    for (const [name, level] of Object.entries(levels)) {
      // Called every frame, so only pass on what can be heard.
      if (!this.loops[name] || Math.abs(level - (this.levels[name] ?? -1)) < 0.015) continue;
      this.levels[name] = level;
      this.#slide(this.loops[name], level, 0.7);
    }
  }

  /** The people nearby see something they like. */
  cheer(loud = 0.4) {
    if (!this.effects || !this.audio || !this.loops.burst || this.held) return;
    const source = this.audio.createBufferSource();
    source.buffer = this.loops.burst;
    source.playbackRate.value = 0.94 + Math.random() * 0.12;
    const level = this.audio.createGain();
    level.gain.value = loud;
    source.connect(level).connect(this.cues);
    source.start();
  }

  /** The music leans back for a moment so a cue can be heard. */
  #duck() {
    if (!this.music || !this.audio) return;
    const { gain } = this.tape;
    const now = this.audio.currentTime;
    const full = MUSIC * SCENES[this.scene].loud;
    gain.setTargetAtTime(full * 0.62, now, 0.04);
    gain.setTargetAtTime(full, now + 0.35, 0.3);
  }

  tone(from, to, seconds, { type = 'sine', gain = 0.1, delay = 0 } = {}) {
    if (!this.effects || !this.audio || this.held) return;
    const start = this.audio.currentTime + delay;
    const osc = this.audio.createOscillator();
    const level = this.audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + seconds);
    level.gain.setValueAtTime(0.0001, start);
    level.gain.exponentialRampToValueAtTime(gain, start + Math.min(0.012, seconds / 5));
    level.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(level).connect(this.cues);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  /** A shoe on the road: a thud and a small tap. */
  step(tired) {
    this.tone(tired ? 120 : 165, tired ? 48 : 70, tired ? 0.12 : 0.07, { gain: tired ? 0.2 : 0.13 });
    this.tone(tired ? 420 : 760, 240, 0.022, { type: 'triangle', gain: 0.035 });
  }
  beat() {
    this.tone(62, 44, 0.13, { gain: 0.24 });
    this.tone(56, 40, 0.13, { gain: 0.15, delay: 0.16 });
  }
  ready() {
    this.tone(440, 440, 0.16);
  }
  go() {
    this.tone(880, 880, 0.4, { gain: 0.12 });
    this.cheer(0.5);
  }
  clean() {
    this.#duck();
    this.tone(660, 990, 0.14);
    this.tone(990, 1320, 0.2, { delay: 0.08 });
  }
  fumbled() {
    this.#duck();
    this.tone(420, 300, 0.2, { type: 'triangle' });
  }
  pass() {
    this.tone(520, 700, 0.12, { gain: 0.045 });
  }
  wall() {
    this.#duck();
    this.tone(150, 34, 0.7, { gain: 0.5 });
    this.tone(190, 48, 0.9, { type: 'triangle', gain: 0.2 });
  }
  finish(place) {
    this.#duck();
    this.cheer(place <= 3 ? 0.8 : 0.4);
    const notes = place <= 3 ? [587, 740, 880, 1175, 1480] : [440, 587, 740];
    notes.forEach((f, k) => this.tone(f, f, 0.8, { delay: k * 0.1, gain: 0.07 }));
  }
}
