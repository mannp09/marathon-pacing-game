// The game: a clock that moves the race on, hands that hold or let go, and a view.

import { KITS } from './content/looks.js';
import { RACES, RIVALS } from './content/races.js';
import { Contest, medalFor, STATIONS, TICK } from './game/contest.js';
import { metersAt } from './game/rivals.js';
import { keep, recall, remember } from './game/saved.js';
import { listRaces, showResult, titleOf } from './play/cards.js';
import { Coach } from './play/coach.js';
import { Hud, ordinal } from './play/hud.js';
import { Sound } from './play/sound.js';
import { Steering } from './play/steering.js';
import { View } from './play/view.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const COUNT = ['3', '2', '1', 'Go'];
const STILL = 12; // seconds after the line when the last picture stops
const BEAT = 0.62; // seconds between the numbers

const saved = recall();
const sound = new Sound(saved);
const steering = new Steering(saved.tilt);
const hud = new Hud(KITS);
const names = RIVALS.map((r) => r.name);
const view = makeView();

let mode = 'title';
let race = RACES.find(({ id }) => !(saved.best[id]?.place <= 3)) ?? RACES[0];
let contest;
let coach = null;
let ghost = null; // the clock of your best run here
let wait = 0; // seconds until the gun
let counted = 0;
let over = 0;
let spare = 0; // real time not yet stepped
let was = null; // where everybody was a step ago
let ahead = []; // who was in front of you a moment ago
let told = 0; // the last 5 km read out
let quiet = 0; // seconds until the next small message
let beat = 0;
let foot = 0;
let asking = false; // the phone has a question up, so the gun waits
let settled = false; // the picture behind the result has stopped moving
let dead = 0; // rivals who have hit the wall
const holds = new Map(); // every finger and key that pushes, with where it is

function makeView() {
  try {
    return new View($('view'), { calm });
  } catch {
    $('no-3d').hidden = false;
    document.querySelector('.title-buttons').hidden = true;
    return null;
  }
}

function setMode(to) {
  mode = to;
  document.body.dataset.mode = to;
  // Only what can be used now can be reached with Tab.
  $('view').tabIndex = to === 'race' ? 0 : -1;
  for (const bar of document.querySelectorAll('.hud')) bar.inert = to !== 'race';
}

const where = () => ({
  you: contest.body.meters,
  lane: contest.you.lane,
  rivals: contest.rivals.map((r) => r.meters),
  lanes: contest.rivals.map((r) => r.place.lane),
});

function line(next) {
  contest = new Contest(next);
  was = where();
  spare = 0;
  over = 0;
  view.load(contest);
}

// ---------------------------------------------------------------- title

function showTitle() {
  setMode('title');
  document.body.classList.remove('walled', 'low', 'empty', 'kick', 'holding');
  $('result').hidden = $('paused').hidden = true;
  $('why-tilt').hidden = !steering.mustAsk;
  sound.set('title');
  sound.hold(false);
  attract();
}

/** Behind the title, a race runs itself. */
function attract() {
  line(race);
  for (let n = 0; n < 60 * 7; n++) auto();
  was = where();
}

function auto() {
  if (contest.station !== null && contest.body.meters > STATIONS[contest.next]) contest.grab();
  contest.step(contest.effort < 0.745);
}

// ---------------------------------------------------------------- race

function start(next = race) {
  race = next;
  setMode('race');
  $('result').hidden = $('paused').hidden = true;
  if ($('races').open) $('races').close();
  line(race);
  sound.set('race');
  sound.hold(false);
  letGo();
  asking = steering.mustAsk;
  steering.listen().then(() => {
    asking = false;
    steering.center(true);
  });
  steering.center(true);
  ghost = saved.best[race.id]?.ghost ?? null;
  coach = saved.taught && saved.steered ? null : new Coach({ all: !saved.taught });
  wait = BEAT * 3 + 0.35;
  counted = 0;
  ahead = contest.rivals.map(() => true);
  told = 0;
  quiet = 0;
  dead = 0;
  hud.begin(contest, names);
  hud.say(`${race.name}. ${race.text}`);
  if (asking) hud.hint('Allow motion to steer by tilting.');
  else if (!coach) hud.hint(ghost ? 'The blue ghost is your best run here. Beat it.' : race.text);
  $('view').focus({ preventScroll: true });
}

function grab() {
  if (mode !== 'race' || wait > 0) return;
  const station = contest.station;
  const how = contest.grab();
  if (!how) return;
  view.take(station);
  if (how === 'clean') sound.clean();
  else sound.fumbled();
  hud.shout(how === 'clean' ? 'Clean Grab' : 'Fumbled', `minor ${how === 'clean' ? 'good' : ''}`);
  hud.say(how === 'clean' ? 'Gel taken' : 'Gel taken, fumbled');
  quiet = 1;
  navigator.vibrate?.(how === 'clean' ? 18 : [12, 40, 12]);
}

function happened(event) {
  if (event === 'missed') {
    hud.shout('Missed the Table', 'minor bad');
    hud.say('Missed the table');
    quiet = 1.2;
  } else if (event === 'wall') {
    const close = contest.left < 1500;
    hud.shout(close ? 'Tank Empty' : 'The Wall', `bad ${close ? 'minor' : ''}`);
    hud.say('You hit the wall');
    sound.wall();
    sound.set('walled');
    if (!calm) view.shake = close ? 0.4 : 1;
    navigator.vibrate?.([60, 40, 120]);
    quiet = 2.5;
  } else if (event === 'finish') finish();
}

function finish() {
  const { place } = contest;
  hud.shout('');
  hud.hint('');
  if (medalFor(place)) view.celebrate();
  sound.finish(place);
  letGo();
}

function results() {
  const best = saved.best[race.id]?.time ?? null;
  const kept = keep(saved, contest);
  saved.taught = saved.steered = true;
  remember(saved);
  setMode('result');
  settled = false;
  sound.set('result');
  document.body.classList.remove('walled', 'low', 'empty', 'kick', 'holding');
  showResult(contest, kept, best);
  hud.say(`${titleOf(contest.place)}.`);
  $('result').focus({ preventScroll: true });
}

/** Small news: who you passed, who passed you, who is done for. */
function news(dt) {
  quiet -= dt;
  const { meters } = contest.body;
  contest.rivals.forEach((rival, k) => {
    const lead = rival.meters - meters;
    const flip = ahead[k] ? lead < -25 : lead > 25;
    if (!flip) return;
    ahead[k] = !ahead[k];
    if (meters < 2500) return;
    if (!ahead[k]) {
      sound.pass();
      if (view.crowdAt(meters) > 0.25) sound.cheer(0.45);
    }
    if (quiet > 0) return;
    hud.shout(ahead[k] ? `${names[k]} goes by` : `Passed ${names[k]}`, `minor ${ahead[k] ? 'bad' : 'good'}`);
    quiet = 1.5;
  });
  const dry = contest.rivals.filter((r) => r.dry);
  if (dry.length > dead) {
    const latest = dry.find((r) => r.meters > meters);
    if (latest && quiet <= 0) {
      hud.shout(`${latest.name} hit the wall`, 'minor');
      quiet = 1.5;
    }
  }
  dead = dry.length;
  if (contest.kicking && !news.kicked) {
    hud.shout('Empty the Tank', 'good');
    sound.set('kick');
    quiet = 1.6;
  }
  news.kicked = contest.kicking;
  const five = Math.floor(meters / 5000);
  if (five > told) {
    told = five;
    hud.say(`${five * 5} kilometers. ${contest.place}${ordinal(contest.place)} place. ${Math.round(contest.body.fuel * 100)} percent fuel.`);
  }
}

function countDown(dt) {
  wait -= dt;
  const n = Math.min(COUNT.length, Math.floor((BEAT * 3 + 0.35 - wait - 0.35) / BEAT) + 1);
  if (n <= counted) return;
  counted = n;
  hud.shout(COUNT[n - 1]);
  if (n < COUNT.length) sound.ready();
  else {
    sound.go();
    steering.center(false);
    hud.hint('');
  }
}

function noises(dt) {
  const step = Math.floor(view.phases[0] / Math.PI);
  const walled = contest.body.wall !== null;
  if (step !== foot && wait <= 0) sound.step(walled);
  foot = step;
  beat -= dt;
  if (beat <= 0 && contest.finish === null && (walled || contest.body.fuel < 0.16)) {
    sound.beat();
    beat = walled ? 0.66 : 0.95;
  }
  // Loud where people stand, louder at the tables and both ends, and thin in between.
  const { meters } = contest.body;
  const table = Math.min(...STATIONS.map((at) => Math.abs(at - meters)));
  const event = Math.max(0, 1 - meters / 2500, 1 - contest.left / 2500, 1 - table / 700);
  sound.air(wait > 0 ? 0.45 : view.crowdAt(meters) * (0.55 + 0.45 * event), windNow());
}

const windNow = () => (race.wind ?? 0) * (1 - 0.8 * contest.shelter);

// ---------------------------------------------------------------- the clock

function frame(time) {
  requestAnimationFrame(frame);
  if (document.hidden || mode === 'paused' || (mode === 'result' && settled && !view.outgrown)) {
    frame.last = time;
    return;
  }
  // Behind the title and the result, half the frames are plenty.
  if (mode !== 'race' && time - frame.last < 31) return;
  const dt = Math.min(0.1, (time - (frame.last ?? time)) / 1000);
  frame.last = time;
  if (mode === 'race') tune(dt);
  if (mode === 'race' && wait > 0 && !asking) countDown(dt);
  const steer = mode === 'race' ? steering.read(dt) : 0;
  if (wait <= 0 || mode === 'title') {
    spare += dt;
    while (spare >= TICK) {
      spare -= TICK;
      was = where();
      if (mode === 'title') auto();
      else for (const event of contest.step(holds.size > 0, steer)) happened(event);
    }
  }
  if (mode === 'title' && contest.finish !== null) attract();

  const mix = spare / TICK;
  const blend = (a, b) => a + (b - a) * mix;
  const { body } = contest;
  const you = blend(was.you, body.meters);
  const shade = ghost && mode === 'race' ? metersAt(ghost, body.seconds + mix * TICK, contest.course.length) : null;
  const done = contest.finish !== null;
  view.draw({
    you,
    lane: blend(was.lane, contest.you.lane),
    drift: contest.you.drift,
    rivals: contest.rivals.map((r, k) => blend(was.rivals[k], r.meters)),
    lanes: contest.rivals.map((r, k) => blend(was.lanes[k], r.place.lane)),
    ghost: shade,
    dry: contest.rivals.map((r) => r.dry),
    fuel: body.fuel,
    effort: contest.effort,
    walled: body.wall !== null,
    waiting: mode === 'race' && wait > 0,
    done,
    medal: medalFor(contest.place) !== null,
    wind: windNow(),
    tucked: contest.shelter,
    behind: contest.rivals.indexOf(contest.behind) + 1,
  }, dt, mode === 'title' ? 'watch' : done ? 'finish' : 'chase');

  if (mode === 'result') {
    over += dt;
    if (over > STILL) settled = true;
  }
  if (mode !== 'race') return;
  noises(dt);
  if (!done) {
    if (wait <= 0) news(dt);
    if (coach) {
      const words = coach.watch(contest, steering, wait > 0 ? 0 : dt);
      if (!asking) hud.hint(words);
      if (coach.done) {
        coach = null;
        saved.taught = saved.steered = true;
        remember(saved);
      }
    } else if (body.seconds > 260) hud.hint('');
  }
  hud.draw(contest, { ghost: shade, calm, holding: holds.size > 0, waiting: wait > 0 }, dt);
  hud.name(done ? [] : view.heads(innerWidth < 720 ? 3 : 5), contest);
  if (done) {
    over += dt;
    if (over > 2.6) results();
  }
}

/** Fewer pixels when a machine cannot keep up. */
function tune(dt) {
  tune.slow = (tune.slow ?? 0) * 0.97 + (dt > 0.024 ? 0.03 : 0);
  tune.wait = (tune.wait ?? 3) - dt;
  if (tune.slow > 0.5 && tune.wait < 0 && view.limit > 1) {
    view.limit = Math.max(1, view.limit - 0.5);
    tune.wait = 3;
    tune.slow = 0;
  }
}

// ---------------------------------------------------------------- pausing

function pause() {
  if (mode !== 'race' || contest.finish !== null) return;
  setMode('paused');
  letGo();
  sound.hold(true);
  $('tilt').hidden = !steering.canTilt;
  $('paused').hidden = false;
  $('resume').focus({ preventScroll: true });
}

function resume() {
  setMode('race');
  $('paused').hidden = true;
  sound.hold(false);
  steering.center(wait > 0);
  steering.neutral = steering.roll; // you may be holding it another way by now
  $('view').focus({ preventScroll: true });
}

// ---------------------------------------------------------------- hands

// One finger pushes. A second one, anywhere, reaches for the gel, and goes on pushing
// if the first is lifted.
const passive = (target) => target instanceof Element && target.closest('button, a, dialog, .sheet') && !target.closest('#push');

function letGo() {
  holds.clear();
  steering.clear();
}

/** The first finger still down steers, from where it is now. */
function grip() {
  const [first] = [...holds.values()].filter(Boolean);
  if (first) steering.grip(first.x, first.touch);
  else steering.letGo();
}

addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || mode !== 'race') return;
  const onGel = event.target instanceof Element && event.target.closest('#gel');
  // A finger that takes a gel while another holds can go on to hold in its place.
  if (passive(event.target) && !(holds.size > 0 && onGel)) return;
  if (holds.size > 0 && !onGel) grab();
  holds.set(event.pointerId, { x: event.clientX, touch: event.pointerType !== 'mouse' });
  if (holds.size === 1) grip();
});
addEventListener('pointermove', (event) => {
  const finger = holds.get(event.pointerId);
  if (!finger) return;
  finger.x = event.clientX;
  if ([...holds.values()].find(Boolean) === finger) steering.slide(finger.x);
});
for (const kind of ['pointerup', 'pointercancel']) {
  addEventListener(kind, (event) => {
    if (holds.delete(event.pointerId)) grip();
  });
}
addEventListener('blur', letGo);
// Sound may only start from a tap or a key.
for (const kind of ['pointerup', 'click', 'keydown']) addEventListener(kind, () => sound.wake());
addEventListener('contextmenu', (event) => mode === 'race' && event.preventDefault());
addEventListener('touchmove', (event) => mode === 'race' && event.preventDefault(), { passive: false });

const PUSH_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
const SIDE_KEYS = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || $('races').open) return;
  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (mode === 'race') pause();
    else if (mode === 'paused') resume();
    return;
  }
  if (mode !== 'race') return;
  const side = SIDE_KEYS[event.code];
  if (side) {
    event.preventDefault();
    steering.key(side, true);
    return;
  }
  if (event.target instanceof Element && event.target.closest('.tools, #give-up') && event.code !== 'ArrowUp') return;
  if (PUSH_KEYS.has(event.code)) {
    event.preventDefault();
    if (!event.repeat) holds.set(event.code, null);
  } else if (event.code === 'KeyG' || event.code === 'Enter') {
    event.preventDefault();
    if (!event.repeat) grab();
  }
});
addEventListener('keyup', (event) => {
  holds.delete(event.code);
  const side = SIDE_KEYS[event.code];
  if (side) steering.key(side, false);
});

$('gel').addEventListener('pointerdown', (event) => {
  event.preventDefault();
  grab();
});
$('gel').addEventListener('click', (event) => event.detail === 0 && grab());
$('pause').addEventListener('click', pause);
$('resume').addEventListener('click', resume);
$('restart').addEventListener('click', () => start());
$('give-up').addEventListener('click', () => start());
$('quit').addEventListener('click', () => {
  showTitle();
  $('start').focus({ preventScroll: true });
});
$('start').addEventListener('click', () => start());
$('again').addEventListener('click', () => start());
$('next').addEventListener('click', () => start(RACES[(RACES.indexOf(race) + 1) % RACES.length]));
// Music, effects and tilt each have a switch, on the title and in the pause sheet.
// The button during a race turns all sound off, and back to how it was.
let before = { music: true, effects: true };

function showSwitches() {
  for (const button of document.querySelectorAll('[data-switch]')) button.setAttribute('aria-pressed', String(saved[button.dataset.switch]));
  $('sound').setAttribute('aria-pressed', String(saved.music || saved.effects));
}

function turn(what, on) {
  saved[what] = on;
  if (what === 'tilt') {
    steering.tilt = on;
    if (on) steering.listen();
  } else sound.turn(what, on);
  remember(saved);
  showSwitches();
}

for (const button of document.querySelectorAll('[data-switch]')) button.addEventListener('click', () => turn(button.dataset.switch, !saved[button.dataset.switch]));
$('sound').addEventListener('click', (event) => {
  const { music, effects } = saved;
  if (music || effects) {
    before = { music, effects };
    turn('music', false);
    turn('effects', false);
  } else {
    turn('music', before.music);
    turn('effects', before.effects);
  }
  // After a click, Space must push again. Someone using Tab stays where they are.
  if (event.detail > 0) $('view').focus({ preventScroll: true });
});
showSwitches();
for (const id of ['title-races', 'result-races']) {
  $(id).addEventListener('click', () => {
    listRaces(saved, start);
    $('races').showModal();
  });
}
$('races-close').addEventListener('click', () => $('races').close());
$('races').addEventListener('click', (event) => event.target === $('races') && $('races').close());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  sound.hold(document.hidden || mode === 'paused');
});

if (view) {
  showTitle();
  requestAnimationFrame(frame);
  // Draw the sounds once the first picture is up.
  setTimeout(() => sound.prepare(), 600);
}
