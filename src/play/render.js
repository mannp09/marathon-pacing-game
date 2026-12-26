// Sound worked out ahead of time, off the main thread, so that playing it costs next to nothing.

export const RATE = 32000;

/** Repeatable chance, so the same sounds come out every time. */
export function chance(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Draw sound into two channels.
 * @param {number} length  samples to keep
 * @param {number} tail  samples past the end, for sounds still ringing
 * @param {(audio: OfflineAudioContext, out: AudioNode) => void} write
 */
export async function render(length, tail, write, rate = RATE) {
  const audio = new OfflineAudioContext(2, length + tail, rate);
  write(audio, audio.destination);
  const drawn = await audio.startRendering();
  return [drawn.getChannelData(0), drawn.getChannelData(1)];
}

/** What rings past the end is laid over the beginning, so a loop has no seam. */
export function fold(channels, length) {
  return channels.map((all) => {
    const loop = all.slice(0, length);
    for (let k = length; k < all.length; k++) loop[(k - length) % length] += all[k];
    return loop;
  });
}

export function toBuffer(audio, channels, rate = RATE) {
  const buffer = audio.createBuffer(channels.length, channels[0].length, rate);
  channels.forEach((data, k) => buffer.copyToChannel(data, k));
  return buffer;
}
