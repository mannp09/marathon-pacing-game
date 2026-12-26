// Guided challenges. Each one sets the scene, locks what is not the point, and
// checks the race itself, so there is more than one way to win.

import { clock, distance, gap, goalClock } from '../core/units.js';
import { halves } from '../core/race.js';
import { lost } from '../core/verdict.js';
import { preset, settle } from '../core/plan.js';

const minutes = (h, m) => (h * 60 + m) * 60;
const GELS = [0.2, 0.4, 0.6, 0.8];
const base = { distance: 'marathon', vo2max: 50, gels: GELS, hidden: [] };

const wallStatus = ({ races, unit }) => `Your tank runs dry at ${distance(races.you.wall, unit)} ${unit.short}.`;

export const CHALLENGES = [
  {
    id: 'wall',
    title: 'Finish Without The Wall',
    text: 'This plan goes out far too fast. Keep the 3:16 goal and get to the line with something in the tank.',
    hint: 'Drag the first points down and the last ones up.',
    lesson: 'Time saved early is paid back with interest. Carbohydrate burns faster than speed rises.',
    locks: ['goal', 'gels'],
    setup: { ...base, course: 'downhill', goal: minutes(3, 16), plan: { shape: settle([0.82, 0.86, 0.92, 0.97, 1.02, 1.07, 1.11, 1.15, 1.18]), hills: false } },
    won: ({ races, goal }) => !lost(races.you, goal),
    status: (now) => (now.races.you.wall === null ? 'No wall.' : wallStatus(now)),
  },
  {
    id: 'negative',
    title: 'Run A True Negative Split',
    text: 'Make the second half at least two minutes faster than the first, and still hit 3:24.',
    hint: 'A gentle slope is plenty. Lower the left side a little.',
    lesson: 'The pace barely changes, but the tank stays fuller for longer. If the day goes badly, you find out with less road left.',
    locks: ['goal', 'gels', 'hills'],
    setup: { ...base, course: 'flat', goal: minutes(3, 24), plan: preset('even') },
    won: ({ races, goal }) => {
      const [first, second] = halves(races.you);
      return !lost(races.you, goal) && first - second >= 120;
    },
    status: (now) => {
      if (now.races.you.wall !== null) return wallStatus(now);
      const [first, second] = halves(now.races.you);
      const change = Math.round(first - second);
      return change === 0 ? 'Both halves take the same time.' : `Second half ${gap(change)} ${change > 0 ? 'faster' : 'slower'}.`;
    },
  },
  {
    id: 'climb',
    title: 'Beat Even Pace On Big Climb Late',
    text: 'The hill starts at 29 km, or mile 18. Finish at least a minute ahead of the even-pace runner.',
    hint: 'Bank a little time on the flat, or let the pace follow the hills.',
    lesson: 'Holding pace on a climb is a sprint in disguise. Even effort slows on the way up, and it wins.',
    locks: ['goal', 'gels'],
    setup: { ...base, course: 'climb', goal: minutes(3, 28), plan: preset('negative') },
    won: ({ races }) => races.even.finish - races.you.finish >= 60,
    status: ({ races }) => {
      const ahead = Math.round(races.even.finish - races.you.finish);
      return ahead === 0 ? 'Level with Even Pace.' : `${gap(ahead)} ${ahead > 0 ? 'ahead of' : 'behind'} Even Pace.`;
    },
  },
  {
    id: 'gels',
    title: 'Make Three Gels Count',
    text: 'The pacing is right, but every gel comes too late. Move the green pins and finish in 3:27.',
    hint: 'The gut passes on about 60 g an hour. A gel needs time to arrive.',
    lesson: 'Fuel only helps if it arrives before the tank is empty. Early and spread out beats late and all at once.',
    locks: ['goal', 'plan', 'hills', 'count'],
    setup: { ...base, course: 'rolling', goal: minutes(3, 27), plan: preset('effort'), gels: [0.86, 0.91, 0.96] },
    won: ({ races, goal }) => !lost(races.you, goal),
    status: (now) => (now.races.you.wall === null ? 'No wall.' : wallStatus(now)),
  },
  {
    id: 'edge',
    title: 'Find The Edge',
    text: 'Same runner, flat course, up to eight gels. Set a goal of 3:12 or faster and make it.',
    hint: 'Add gels first, then lower the goal a minute at a time.',
    lesson: 'More fuel moves the edge, until the gut is passing on all it can.',
    locks: [],
    setup: { ...base, course: 'flat', goal: minutes(3, 22), plan: preset('even') },
    won: ({ races, goal }) => goal <= minutes(3, 12) && !lost(races.you, goal),
    status: (now) => (lost(now.races.you, now.goal) ? `Goal ${goalClock(now.goal)}, finish ${clock(now.races.you.finish)}.` : `${goalClock(now.goal)} works. Go faster.`),
  },
];
