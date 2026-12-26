// Wiring: the visitor's choices go into the model, and what comes out goes to
// every view. No view talks to another.

import { COURSES, DISTANCES, madeUpCourse } from './content/courses.js';
import { RUNNERS } from './content/runners.js';
import { bandText } from './core/band.js';
import { addGel, dropGel, moveGel } from './core/gels.js';
import { FITNESS, MAX_GELS, readLink, RIVALS, writeLink } from './core/link.js';
import { moveHandle, preset, PRESETS } from './core/plan.js';
import { goalRange, snapshot, timeAt } from './core/race.js';
import { goodGoal, keepInRange, OPENING, runAll } from './core/setup.js';
import { clock, distance, goalClock, UNITS } from './core/units.js';
import { verdict } from './core/verdict.js';
import { Curve } from './view/curve.js';
import { $, copy, fillSelect, segmented } from './view/dom.js';
import { Ideas } from './view/ideas.js';
import { openGpx } from './view/openGpx.js';
import { Quest } from './view/quest.js';
import { drawBand, drawSplits } from './view/splits.js';
import { Stage } from './view/stage.js';
import { Standings } from './view/standings.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const OWN = { id: 'own', name: 'Your Course' };
const SPEEDS = [60, 300, 900]; // race seconds for each real one
const ids = (list) => list.map((item) => item.id);

// ---------------------------------------------------------------- state

let setup = { ...OPENING, ...readLink(location.hash.slice(1), { courses: ids(COURSES), distances: ids(DISTANCES) }) };
let own = null; // the course from the visitor's own file, kept in memory only
let course;
let range;
let races;
let now = 0; // seconds on the race clock
let playing = false;
let speed = 300;
let follow = null;
let splitsOf = 'you';

const unit = () => UNITS[setup.unit];
const locked = (what) => quest.current?.locks.includes(what) ?? false;
const field = () => RUNNERS.filter(({ id }) => !setup.hidden.includes(id));
const longest = () => Math.max(...field().map(({ id }) => races[id].finish));

// ---------------------------------------------------------------- views

const stage = makeStage();
const curve = new Curve($('curve'), {
  onHandle: (k, pace) => !locked('plan') && change({ plan: moveHandle(course, setup.plan, setup.goal, k, pace) }),
  onGel: (k, to) => !locked('gels') && change({ gels: moveGel(setup.gels, k, to) }),
  onDropGel: (k) => !locked('gels') && !locked('count') && change({ gels: dropGel(setup.gels, k) }),
  onScrub: (at) => {
    setPlaying(false);
    now = at >= 1 ? longest() : timeAt(races.you, at * course.length);
    showMoment();
  },
});
const standings = new Standings($('standings'), {
  onFollow: (id) => look(follow === id ? null : id),
  onToggle(id) {
    const hidden = setup.hidden.includes(id) ? setup.hidden.filter((h) => h !== id) : [...setup.hidden, id];
    if (follow === id) look(null);
    change({ hidden });
  },
});
const ideas = new Ideas();
const quest = new Quest({
  onStart(challenge) {
    look(null);
    change({ ...challenge.setup, plan: { ...challenge.setup.plan, shape: [...challenge.setup.plan.shape] } });
    now = 0;
    setPlaying(!calm);
    $('top').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  },
  onLeave: () => change({}),
});

function makeStage() {
  try {
    return new Stage({ canvas: $('stage'), tags: $('tags'), over: [$('quest'), document.querySelector('.view')], calm, onPick: look, onTurn: () => showWayBack(true) });
  } catch {
    $('no-3d').hidden = false;
    $('stage').hidden = true;
    return null;
  }
}

function look(id) {
  follow = id;
  stage?.look(id);
  showWayBack(id !== null);
  showMoment();
}

/** Away from the first view, the title makes room and a button leads back. */
function showWayBack(away) {
  if (!stage) return;
  $('whole').hidden = !away;
  $('scene').classList.toggle('away', away);
}

// ---------------------------------------------------------------- the model

/** Take a change to the setup, run the four races again and show the result. */
function change(part) {
  const before = setup;
  setup = { ...setup, ...part };
  const moved = !course || ['course', 'distance'].some((key) => part[key] !== undefined && part[key] !== before[key]) || part.course === 'own';
  if (moved) {
    course = setup.course === 'own' ? own : madeUpCourse(setup.course, setup.distance);
    stage?.loadCourse(course, unit());
    now = Math.min(now, before.goal);
  } else if (setup.unit !== before.unit) stage?.setUnit(unit());
  range = goalRange(course, setup.vo2max);
  setup.goal = keepInRange(setup.goal, range);
  races = runAll(course, setup);

  stage?.setGels(setup.gels);
  for (const [id, race] of Object.entries(races)) stage?.setRace(id, race);
  showSetup();
  showMoment();
  scheduleSlow();
  quest.check({ races, goal: setup.goal, unit: unit() });
}

/** Changes that alter what is possible also pick a goal worth pacing. */
function changeScene(part) {
  const next = { ...setup, ...part };
  const place = next.course === 'own' ? own : madeUpCourse(next.course, next.distance);
  change({ ...part, goal: goodGoal(place, next.vo2max, next.gels) });
}

// The tables, the pace band and the address do not need to keep up with a drag.
let slowTimer;
function scheduleSlow() {
  clearTimeout(slowTimer);
  slowTimer = setTimeout(() => {
    showSplits();
    drawBand($('band'), $('band-name'), course, setup.plan, setup.goal, unit());
    history.replaceState(null, '', setup.course === 'own' ? location.pathname : `#${writeLink(setup)}`);
  }, 120);
}

// ---------------------------------------------------------------- showing it

const pickUnit = segmented($('unit'), Object.values(UNITS).map(({ id, short }) => ({ id, name: short })), (id) => change({ unit: id }));
const pickPreset = segmented($('presets'), Object.entries(PRESETS).map(([id, { name }]) => ({ id, name })), (id) => change({ plan: preset(id) }));
const pickSplits = segmented($('splits-of'), RUNNERS, (id) => {
  splitsOf = id;
  showSplits();
});
fillSelect($('speed'), SPEEDS.map((s) => ({ id: s, name: `${s}x Speed` })));
$('speed').value = speed;
fillSelect($('course'), COURSES);
fillSelect($('vo2max'), FITNESS.map((v) => ({ id: v, name: `VO2max ${v}` })));

function showSplits() {
  pickSplits(splitsOf);
  drawSplits($('splits-table'), races[splitsOf], unit());
}

/** The preset a plan still matches exactly, if any. */
const presetOf = ({ shape, hills }) => Object.keys(PRESETS).find((id) => PRESETS[id].hills === hills && PRESETS[id].shape.every((v, k) => Math.abs(v - shape[k]) < 0.002));

function showSetup() {
  const { goal, plan, gels, hidden } = setup;
  const rivals = RIVALS.filter((id) => !hidden.includes(id)).map((id) => races[id]);
  curve.render({
    course, plan, gels, unit: unit(), base: races.you.base,
    races: field().map(({ id }) => ({ id, race: races[id] })),
  });
  $('curve').classList.toggle('locked', locked('plan'));
  $('curve').classList.toggle('locked-gels', locked('gels'));
  $('verdict').textContent = verdict(races.you, rivals, goal, unit());

  $('course').value = setup.course;
  // A visitor's own file has its own length, which is seldom a marathon.
  const mine = setup.course === 'own';
  fillSelect($('distance'), mine ? [{ id: 'own', name: `${distance(course.length, unit())} ${unit().short}` }] : DISTANCES);
  $('distance').value = mine ? 'own' : setup.distance;
  $('vo2max').value = setup.vo2max;
  Object.assign($('goal'), { min: range.fastest / 60, max: range.slowest / 60 });
  $('goal').value = goal / 60;
  $('goal').style.setProperty('--fill', `${((goal - range.fastest) / (range.slowest - range.fastest)) * 100}%`);
  $('goal').setAttribute('aria-valuetext', goalClock(goal));
  $('goal-text').textContent = goalClock(goal);
  $('hills').setAttribute('aria-pressed', plan.hills);
  $('gel-count').textContent = gels.length === 1 ? '1 Gel' : `${gels.length} Gels`;
  pickUnit(setup.unit);
  pickPreset(presetOf(plan));

  const guided = Boolean(quest.current);
  $('lab').classList.toggle('guided', guided);
  fitStage();
  $('course').disabled = $('vo2max').disabled = $('open-gpx').disabled = guided;
  $('distance').disabled = guided || setup.course === 'own';
  $('goal').disabled = locked('goal');
  $('goal-down').disabled = locked('goal') || goal <= range.fastest;
  $('goal-up').disabled = locked('goal') || goal >= range.slowest;
  $('hills').disabled = locked('hills');
  for (const button of $('presets').children) button.disabled = locked('plan') || (locked('hills') && PRESETS[button.dataset.id].hills);
  $('gel-more').disabled = locked('gels') || locked('count') || gels.length >= MAX_GELS;
  $('gel-less').disabled = locked('gels') || locked('count') || !gels.length;
  $('copy-link').hidden = setup.course === 'own'; // a link cannot carry a file that stays here
  ideas.render({ vo2max: setup.vo2max, unit: unit(), flatPace: goal / course.length });
}

/** Everything that depends on the race clock. */
function showMoment(dt = 0) {
  if (!races) return;
  now = Math.max(0, Math.min(now, longest()));
  const moments = new Map(field().map(({ id }) => [id, snapshot(races[id], now)]));
  const { you } = Object.fromEntries(moments);
  $('clock').textContent = clock(now);
  curve.setTime(you.meters / course.length, `${clock(now)}, ${distance(you.meters, unit())} ${unit().short}`);
  standings.update(moments, races, unit(), follow);
  stage?.draw([...moments].map(([id, moment]) => ({ id, now: moment, fraction: moment.meters / course.length })), dt, playing);
}

function setPlaying(on) {
  if (on && now >= longest()) now = 0;
  playing = on;
  $('play').classList.toggle('playing', on);
  $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
}

let last;
function frame(time) {
  const dt = Math.min((time - (last ?? time)) / 1000, 0.1);
  last = time;
  if (playing) {
    now += dt * speed;
    if (now >= longest()) setPlaying(false);
    showMoment(dt);
  } else if (stage?.stale) showMoment(dt);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- controls

$('play').addEventListener('click', () => setPlaying(!playing));
$('speed').addEventListener('change', (e) => (speed = Number(e.target.value)));
$('whole').addEventListener('click', () => look(null));
$('goal').addEventListener('input', (e) => change({ goal: e.target.value * 60 }));
$('goal-down').addEventListener('click', () => change({ goal: setup.goal - 60 }));
$('goal-up').addEventListener('click', () => change({ goal: setup.goal + 60 }));
$('course').addEventListener('change', (e) => changeScene({ course: e.target.value }));
$('distance').addEventListener('change', (e) => changeScene({ distance: e.target.value }));
$('vo2max').addEventListener('change', (e) => changeScene({ vo2max: Number(e.target.value) }));
$('hills').addEventListener('click', () => change({ plan: { ...setup.plan, hills: !setup.plan.hills } }));
$('gel-more').addEventListener('click', () => change({ gels: addGel(setup.gels) }));
$('gel-less').addEventListener('click', () => change({ gels: setup.gels.slice(0, -1) }));

$('open-gpx').addEventListener('click', () => $('gpx').click());
$('gpx').addEventListener('change', async (e) => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  const note = $('gpx-note');
  try {
    own = await openGpx(file);
    fillSelect($('course'), [...COURSES, OWN]);
    changeScene({ course: 'own' });
    note.textContent = 'Read in this page. Never uploaded.';
    note.className = '';
  } catch (error) {
    note.textContent = error.name === 'TrackError' ? error.message : 'That file could not be read.';
    note.className = 'bad';
  }
});

$('print').addEventListener('click', () => window.print());
$('copy-band').addEventListener('click', (e) => copy(e.currentTarget, bandText(course, setup.plan, setup.goal, unit())));
$('copy-link').addEventListener('click', (e) => copy(e.currentTarget, `${location.href.split('#')[0]}#${writeLink(setup)}`));

document.addEventListener('keydown', (e) => {
  if (e.key !== ' ' || e.ctrlKey || e.metaKey || e.target.closest('button, select, input, a, [tabindex="0"]:not([role="slider"])')) return;
  e.preventDefault();
  setPlaying(!playing);
});

window.addEventListener('hashchange', () => {
  const part = readLink(location.hash.slice(1), { courses: ids(COURSES), distances: ids(DISTANCES) });
  if (!Object.keys(part).length) return;
  if (quest.current) quest.leave();
  change(part);
});

/** Tell the camera how many pixels of the stage are covered by words. */
function fitStage() {
  const guided = Boolean(quest.current);
  const short = $('stage-box').clientHeight < 360;
  const words = guided ? $('quest').offsetHeight + 26 : short ? 64 : 104;
  if (matchMedia('(min-width: 861px)').matches) stage?.resize({ top: words, bottom: 76 });
  else stage?.resize({ top: guided ? 14 : 66, bottom: 18 });
}
new ResizeObserver(fitStage).observe($('stage-box'));

change({});
now = setup.goal * 0.3;
setPlaying(!calm);
requestAnimationFrame(frame);
