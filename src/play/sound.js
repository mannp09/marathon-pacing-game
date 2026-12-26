// Small synthesized sounds. Nothing to download.

export class Sound {
  constructor(on) {
    this.on = on;
  }

  /** Browsers only allow audio after a tap or a key, so wake it up there. */
  wake() {
    if (!this.on) return;
    try {
      this.audio ??= new AudioContext();
      if (this.audio.state === 'suspended') this.audio.resume();
      this.crowd ??= this.#hush();
    } catch {
      this.audio = null; // no audio here, so play in silence
    }
  }

  set(on) {
    this.on = on;
    if (on) this.wake();
    else this.audio?.suspend();
  }

  rest() {
    this.audio?.suspend();
  }

  #noise() {
    if (this.grain) return this.grain;
    const { audio } = this;
    this.grain = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const data = this.grain.getChannelData(0);
    for (let k = 0; k < data.length; k++) data[k] = Math.random() * 2 - 1;
    return this.grain;
  }

  /** A crowd is filtered noise that swells near people. */
  #hush() {
    const { audio } = this;
    const source = audio.createBufferSource();
    source.buffer = this.#noise();
    source.loop = true;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const level = audio.createGain();
    level.gain.value = 0;
    source.connect(filter).connect(level).connect(audio.destination);
    source.start();
    return { filter, level };
  }

  /** @param {number} cheer 0 to 1  @param {number} wind 0 to 1 */
  air(cheer, wind) {
    if (!this.on || !this.audio || !this.crowd) return;
    const now = this.audio.currentTime;
    this.crowd.level.gain.setTargetAtTime(0.012 + cheer * 0.07 + wind * 0.05, now, 0.3);
    this.crowd.filter.frequency.setTargetAtTime(wind > cheer ? 420 : 1050, now, 0.4);
  }

  tone(from, to, seconds, { type = 'sine', gain = 0.1, delay = 0 } = {}) {
    if (!this.on || !this.audio) return;
    const start = this.audio.currentTime + delay;
    const osc = this.audio.createOscillator();
    const level = this.audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + seconds);
    level.gain.setValueAtTime(0.0001, start);
    level.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    level.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(level).connect(this.audio.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  #tap(pitch, gain, seconds) {
    if (!this.on || !this.audio) return;
    const start = this.audio.currentTime;
    const source = this.audio.createBufferSource();
    source.buffer = this.#noise();
    const filter = this.audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = pitch;
    const level = this.audio.createGain();
    level.gain.setValueAtTime(gain, start);
    level.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter).connect(level).connect(this.audio.destination);
    source.start(start, Math.random());
    source.stop(start + seconds + 0.02);
  }

  step(tired) {
    this.#tap(tired ? 190 : 420, tired ? 0.22 : 0.13, tired ? 0.12 : 0.06);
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
  }
  clean() {
    this.tone(660, 990, 0.14);
    this.tone(990, 1320, 0.2, { delay: 0.08 });
  }
  fumbled() {
    this.tone(420, 300, 0.2, { type: 'triangle' });
  }
  pass() {
    this.tone(520, 700, 0.12, { gain: 0.045 });
  }
  wall() {
    this.#tap(240, 0.7, 0.5);
    this.tone(190, 48, 0.9, { type: 'triangle', gain: 0.2 });
  }
  finish(place) {
    const notes = place <= 3 ? [392, 494, 587, 784, 988] : [392, 440, 494];
    notes.forEach((f, k) => this.tone(f, f, 0.8, { delay: k * 0.1, gain: 0.08 }));
  }
}
