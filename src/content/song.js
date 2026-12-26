// The music, written as notes. D major, 76 beats a minute, four sections of eight bars.
// test/song.test.js checks that every note is in key and in range.

export const TEMPO = 76;
export const BEATS = 4; // in a bar
export const BARS = 8; // in a section
export const SWING = 0.58; // where the second eighth of a beat falls, 0.5 being straight
export const SCALE = [2, 4, 6, 7, 9, 11, 1]; // D E F# G A B C#
export const TUNE = [2, 4, 6, 9, 11]; // the melody keeps to five of them

/** Each chord: the bass note, and the four notes above it, as steps from C. */
export const CHORDS = {
  Gmaj9: { bass: 7, tones: [11, 2, 6, 9] },
  Fsm11: { bass: 6, tones: [9, 1, 4, 11] },
  Em9: { bass: 4, tones: [7, 11, 2, 6] },
  A9sus: { bass: 9, tones: [2, 4, 7, 11] },
  A9: { bass: 9, tones: [1, 4, 7, 11] },
  Dmaj9: { bass: 2, tones: [6, 9, 1, 4] },
  Bm9: { bass: 11, tones: [2, 6, 9, 1] },
};

// `hits` are the beats the keys play on. The melody is [bar, beat, note, beats long].
export const SECTIONS = [
  {
    name: 'Easy Miles',
    chords: ['Gmaj9', 'Fsm11', 'Em9', 'A9sus', 'Dmaj9', 'Bm9', 'Em9', 'A9'],
    hits: [0, 2.5],
    melody: [[1, 1, 76, 1.5], [1, 2.5, 74, 1], [2, 0.5, 71, 2], [4, 1, 78, 1], [4, 2, 76, 0.5], [4, 2.5, 74, 1.5], [6, 1.5, 71, 0.5], [6, 2, 74, 2]],
  },
  {
    name: 'Second Wind',
    chords: ['Bm9', 'Gmaj9', 'Dmaj9', 'A9sus', 'Bm9', 'Em9', 'Gmaj9', 'A9sus'],
    hits: [0, 1.5, 3],
    melody: [[0, 2, 78, 1], [0, 3, 81, 1], [1, 0.5, 78, 2], [2, 2.5, 76, 0.5], [2, 3, 74, 1], [3, 1, 76, 2], [5, 0.5, 71, 0.5], [5, 1, 74, 0.5], [5, 1.5, 76, 2], [7, 2, 74, 1.5]],
  },
  {
    name: 'Long Road',
    chords: ['Em9', 'Fsm11', 'Gmaj9', 'Gmaj9', 'Em9', 'Fsm11', 'Bm9', 'A9sus'],
    hits: [0],
    melody: [[0, 2.5, 83, 1.5], [2, 1, 81, 1], [2, 2, 78, 2], [4, 2.5, 76, 0.5], [4, 3, 78, 1], [6, 0.5, 74, 3]],
  },
  {
    name: 'Coming Home',
    chords: ['Dmaj9', 'Gmaj9', 'Bm9', 'A9sus', 'Gmaj9', 'Fsm11', 'Em9', 'A9'],
    hits: [0, 2, 3.5],
    melody: [[0, 1, 74, 0.5], [0, 1.5, 76, 0.5], [0, 2, 78, 1.5], [1, 2, 83, 1], [1, 3, 81, 1], [2, 1.5, 78, 2], [4, 1, 71, 0.5], [4, 1.5, 74, 1], [5, 1, 76, 1.5], [6, 0.5, 78, 0.5], [6, 1, 76, 0.5], [6, 1.5, 74, 2]],
  },
];

const LOW = 55; // the keys stay between these two notes
const HIGH = 74;

/** Every way to place four tones on the keys inside the range, no wider than a tenth or so. */
function placings(tones) {
  let lists = [[]];
  for (const tone of tones) {
    const spots = [];
    for (let note = LOW; note <= HIGH; note++) if (note % 12 === tone) spots.push(note);
    lists = lists.flatMap((list) => spots.map((note) => [...list, note]));
  }
  return lists.map((list) => list.sort((a, b) => a - b)).filter((list) => list[3] - list[0] <= 15 && list.every((n, k) => k === 0 || n > list[k - 1]));
}

const travel = (from, to) => from.reduce((sum, note, k) => sum + Math.abs(note - to[k]), 0);

/** The notes of every chord in the song, each one moving as little as it can from the last. */
export function voicings() {
  let last = [57, 61, 66, 69];
  return SECTIONS.map(({ chords }) => chords.map((name) => {
    last = placings(CHORDS[name].tones).sort((a, b) => travel(last, a) - travel(last, b))[0];
    return last;
  }));
}

/** The bass note for a chord, between E1 and D#2. */
export const bassOf = (name) => 28 + ((CHORDS[name].bass - 4 + 12) % 12);

/** A beat with the swing in it: whole beats stay, halves come late. */
export const swung = (beat) => Math.floor(beat) + (beat % 1 === 0.5 ? SWING : beat % 1);

export const secondsPerBeat = 60 / TEMPO;
export const sectionSeconds = BARS * BEATS * secondsPerBeat;
