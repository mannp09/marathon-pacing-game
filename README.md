# Marathon Pacing Game

**A marathon in ninety seconds.** Hold to push, let go to ease, and get to the line before the tank runs dry.

### [Play The Marathon Pacing Game](https://mannp09.github.io/marathon-pacing-game/)

![A runner in white in the middle of a race, seen from behind, with rivals ahead, a crowd on both sides and an effort dial below](preview.png)

Your effort is the race. Go too hard and the fuel burns off faster than you can eat it. Then comes the wall, and the rest of the field goes by. The runner who spends evenly wins.

## How To Play

| | Keyboard | Mouse | Touch |
|---|---|---|---|
| Push | Hold Space | Hold anywhere | Hold anywhere |
| Ease | Let go | Let go | Let go |
| Move left or right | Left and Right, or A and D | Slide while you hold | Tilt the phone, or slide the finger that holds |
| Take a gel | Enter or G | Gel button | Gel button, or a second finger |
| Pause | P or Esc | Pause button | Pause button |

- **Watch the green line.** The course at the top turns red past the point where your tank runs out.
- **Take the gels.** There is a table every 5 km. Tap as the ring closes. The arrow says which side the table is on, and being on that side gives you more time.
- **Tuck in.** Move behind another runner, onto the soft patch on the road, and the air is cheaper. On the coast it is a lot cheaper.
- **Empty the tank.** In the last 2 km you can push past your limit, if you saved something for it.

Level the phone, or let go, and you drift back to the middle. You can win from there without ever steering.

However you hold the phone at the start counts as level. An iPhone asks before it shares motion, and if you say no, sliding a finger works instead. Tilt can be turned off in the pause menu.

Music and Sound Effects have their own switches on the title and in the pause menu. The speaker button during a race turns off both.

## Six Races

| Race | Twist |
|---|---|
| City Lights | Flat and fast |
| Rolling Hills | Six climbs that push you into the red |
| Headwind Coast | Wind all the way, unless you hide from it |
| Desert Heat | Hotter every hour, and only the tables cool you |
| Big Climb Late | A mountain at 29 km |
| The Big One | Hills, wind and heat, against the best field |

Eleven rivals run each one, with their own habits. Some go out too fast and pay for it. The first three places take the medals. All six races are open from the start, and your best run comes back as a pale blue ghost to chase. Bests are kept in your browser and nowhere else.

## Plan Lab

[Plan Lab](https://mannp09.github.io/marathon-pacing-game/lab.html) is the slower side of the same idea. Draw a pacing plan and race it against even, negative and positive splits.

- Drag the pace curve. The goal time stays fixed, so going faster in one place slows every other part.
- Open your own GPX file. It is read inside the page and never uploaded or stored.
- Take five short challenges, read every split in kilometers or miles, and print a pace band.

## How It Works

The game and the lab share one teaching model of a made-up 70 kg runner. It is not training or medical advice.

**1. A slope has a price.** Minetti and colleagues (2002) measured the energy to run one meter at grade *i*, in J/kg:

```
C(i) = 155.4 i^5 - 30.4 i^4 - 43.3 i^3 + 46.3 i^2 + 19.5 i + 3.6
```

Effort is power as a share of VO2max: `C(i) x speed / top power`.

**2. Effort sets the fuel.** The share of energy that comes from carbohydrate is

```
share = max(0.45, 1.73 x effort^2.5)
```

This curve is a fit made for this project. It passes within one standard error of all three means that van Loon and colleagues (2001) measured in eight trained cyclists, and climbs about as steeply as the glycogen depletion in Gollnick and colleagues (1974). It passes 100% near 80% effort, where the extra stands for glycogen that turns to lactate.

**3. The tank is small.** The store is 1,600 kcal, the typical trained figure in Rapoport (2010). A gel adds 25 g, and the gut passes on at most 60 g an hour, so late gels arrive too late. When the store is empty, the runner drops to half effort, or slightly more while a gel is still arriving.

**4. The race follows.** Each course is cut into 480 steps of slope. In the lab a plan is run over them. In the game your effort is, 60 times a second, with 130 race seconds in each real one. Rivals are worked out before the gun with the same body model.

### What Is Made Up For The Game

How quickly effort rises and falls, the lean of a climb, the timing at the tables, the room each side of the road gives you, the kick, and the size of the wind, the slipstream and the heat. They are set so that the races play well, not taken from a study. A headwind costs about 10% more energy alone, 14% in the strongest gusts. A runner in front takes 80% of that away, and full heat burns 34% more fuel.

### Where The Sound Comes From

There are no recordings. The crowd is dozens of separate voices, each a simple model of a throat and mouth, with hand claps, a whistle and a cowbell mixed in. It is loud where people stand and thin where they do not. The music is an original piece in D major at 76 beats a minute, written as notes in [`src/content/song.js`](src/content/song.js) and played by an electric piano, bass and drums that are also made in code.

### What It Leaves Out

Fatigue, muscle damage, training and stomach trouble. Real downhills hurt legs. The wall here is a clean switch; the real one is a slide. The slope curve was measured on a treadmill, and the fuel data on bicycles. The 3D views draw hills much taller than life.

## The Code

```
src/core/     the model: no page, no clock, no chance
src/game/     the rules of a race, built on the model
src/play/     draws the race, plays the sounds, shows the numbers
src/content/  courses, races, rivals, looks and challenges
src/view/     Plan Lab
```

| File | Job |
|---|---|
| [`src/game/contest.js`](src/game/contest.js) | A race, moved on one step at a time |
| [`src/game/athlete.js`](src/game/athlete.js) | One body, and how far its tank will reach |
| [`src/game/lanes.js`](src/game/lanes.js), [`src/game/tilt.js`](src/game/tilt.js) | Who is where across the road, and what a tilt means |
| [`src/game/rivals.js`](src/game/rivals.js) | The field, and why some of it hits the wall |
| [`src/game/lesson.js`](src/game/lesson.js) | What the race was about, in a sentence |
| [`src/core/cost.js`](src/core/cost.js), [`src/core/fuel.js`](src/core/fuel.js) | The price of a slope, and the fuel behind an effort |
| [`src/play/steering.js`](src/play/steering.js) | Tilt, a sliding finger or keys, as one wheel |
| [`src/play/sound.js`](src/play/sound.js), [`crowd.js`](src/play/crowd.js), [`music.js`](src/play/music.js) | The mixer, the crowd and the band |
| [`src/play/runners.js`](src/play/runners.js) | One skeleton, posed for everybody |
| [`src/play/scenery.js`](src/play/scenery.js) | Land, road, crowds and tables |
| [`src/play/view.js`](src/play/view.js) | The 3D scene and its cameras |
| [`src/main.js`](src/main.js) | The clock, the hands and the screens |
| [`src/lab.js`](src/lab.js) | Connects Plan Lab |

Plain JavaScript modules and [three.js](https://threejs.org), which is included. Everything you see and hear is made in code. No framework, no build step, no requests to anyone else.

## Run It

```sh
git clone https://github.com/mannp09/marathon-pacing-game.git
cd marathon-pacing-game
npx serve .
```

Any static server works. Opening the file directly does not, because browsers block modules from `file://`.

```sh
npm test
```

Scripted players race every course. The tests check that a level effort wins each one, that every medal can be reached, that a fast start and a flat-out start lose, and that the green line tells the truth on every course. They check that the runner never leaves the middle alone, that tilt means the same in every way of holding a phone, and that the music stays in key. They also check the formulas against the published numbers, and that broken files, addresses and saved data are refused.

## Sources

- Minetti AE, Moia C, Roi GS, Susta D, Ferretti G. [Energy cost of walking and running at extreme uphill and downhill slopes](https://doi.org/10.1152/japplphysiol.01177.2001). *J Appl Physiol* 93, 2002.
- van Loon LJC and others. [The effects of increasing exercise intensity on muscle fuel utilisation in humans](https://doi.org/10.1111/j.1469-7793.2001.00295.x). *J Physiol* 536, 2001.
- Gollnick PD, Piehl K, Saltin B. [Selective glycogen depletion pattern in human muscle fibres](https://doi.org/10.1113/jphysiol.1974.sp010639). *J Physiol* 241, 1974.
- Rapoport BI. [Metabolic factors limiting performance in marathon runners](https://doi.org/10.1371/journal.pcbi.1000960). *PLoS Comput Biol* 6, 2010.
- Daniels J, Gilbert J. *Oxygen Power: Performance Tables for Distance Runners*, 1979.

## License

[MIT](LICENSE) © Mann Patel. three.js is under the [MIT License](vendor/three/LICENSE). The Manrope typeface is under the [SIL Open Font License](fonts/OFL.txt).
