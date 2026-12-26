# Marathon Pace Visualizer

**A marathon pacing lab.** Draw a pacing plan, race it over a 3D course against three rivals, and see who runs out of fuel.

### [Open The Marathon Pace Visualizer](https://mannp09.github.io/marathon-pace-visualizer/)

![Four runners on a 3D course of rolling hills, above a pacing chart with draggable points and falling fuel lines](preview.png)

Everyone in the race has the same goal time, the same fitness and the same gels. Only the pacing differs. So when someone hits the wall, it is the plan that did it.

## What You Can Do

- **Drag the pace curve.** The goal time is fixed, so going faster in one place slows every other part. The fuel lines underneath move as you drag.
- **Race it.** Play, scrub and speed up. See the whole course, or run beside anyone. A red wall stands where a runner ran dry.
- **Change the day.** Four made-up courses, marathon or half, six fitness levels, up to eight gels you place yourself.
- **Slow for hills.** One switch turns a plan from even pace into even effort, and shows why they are not the same.
- **Take five short challenges.** Avoid the wall, run a true negative split, beat even pace up a late climb, time three gels, find the edge.
- **Open your own GPX file.** It is read inside the page and never uploaded or stored. Pieces of a paused recording are joined end to end.
- **Keep the plan.** Every split in kilometers or miles, a pace band to print or copy, and an address that holds the whole setup.

Mouse, touch and keyboard all work. Every point and gel on the chart takes arrow keys.

## How It Works

This is a teaching model of one made-up 70 kg runner. It is not training or medical advice.

**1. A slope has a price.** Minetti and colleagues (2002) measured the energy to run one meter at grade *i*, in J/kg:

```
C(i) = 155.4 i^5 - 30.4 i^4 - 43.3 i^3 + 46.3 i^2 + 19.5 i + 3.6
```

Effort is power as a share of VO2max: `C(i) x speed / top power`. At a steady pace, effort rises on every climb. "Slow For Hills" multiplies the pace by `C(i) / C(0)`, which keeps effort level instead.

**2. Effort sets the fuel.** The share of energy that comes from carbohydrate is

```
share = max(0.45, 1.73 x effort^2.5)
```

This curve is a fit made for this project. It passes within one standard deviation of all three trained-cyclist measurements by van Loon and colleagues (2001), and climbs about as steeply as the glycogen depletion in Gollnick and colleagues (1974). It passes 100% near 80% effort, where the extra stands for glycogen that turns to lactate.

**3. The tank is small.** The store is 1,600 kcal, the typical trained figure in Rapoport (2010). A gel adds 25 g, and the gut passes on at most 60 g an hour, so late gels arrive too late. When the store is empty, the runner drops to half effort, or slightly more while a gel is still arriving. No runner can go past 100% of VO2max.

**4. The race follows.** Each course is cut into 480 steps. Every step spends energy, burns carbohydrate, absorbs gel and moves the clock. The fastest goal on offer comes from the Daniels and Gilbert (1979) curve for how much of VO2max can be held for how long.

Three things fall out of this without being written in:

- For one goal time, even *effort* leaves the most fuel on every course.
- Pace is a poor guide on hills. On Big Climb Late, a negative split in pace loses to an even one.
- A gentle negative split costs almost nothing on the flat and has more in the tank at 30 km than even pace.

### What It Leaves Out

Heat, wind, air resistance, fatigue, muscle damage, training and stomach trouble. Real downhills hurt legs, and few runners can use all the energy they save there. The wall here is a clean switch; the real one is a slide. The slope curve was measured on a treadmill, and the fuel data on bicycles. The 3D view draws hills much taller than life.

## The Code

```
src/core/     the model: no page, no clock, no chance, all tested
src/content/  courses, runners, challenges and measured values
src/view/     everything that draws or listens
src/main.js   connects them
```

| File | Job |
|---|---|
| [`src/core/cost.js`](src/core/cost.js) | The price of a slope |
| [`src/core/fuel.js`](src/core/fuel.js) | Effort, carbohydrate, the store and the gut |
| [`src/core/plan.js`](src/core/plan.js) | Nine points that always add up to the goal time |
| [`src/core/race.js`](src/core/race.js) | Runs a plan over a course, step by step |
| [`src/core/gpx.js`](src/core/gpx.js) | Checks, smooths and resamples a recorded track |
| [`src/core/link.js`](src/core/link.js) | The setup as an address, read defensively |
| [`src/content/challenges.js`](src/content/challenges.js) | The five challenges and what counts as winning |
| [`src/view/curve.js`](src/view/curve.js) | The pacing chart you drag |
| [`src/view/stage.js`](src/view/stage.js) | The 3D scene: [ground](src/view/ground.js), [road](src/view/road.js), [runners](src/view/figure.js) and [camera](src/view/camera.js) |

Plain JavaScript modules, SVG and [three.js](https://threejs.org), which is included. No framework, no build step, no requests to anyone else.

## Run It

```sh
git clone https://github.com/mannp09/marathon-pace-visualizer.git
cd marathon-pace-visualizer
npx serve .
```

Any static server works. Opening the file directly does not, because browsers block modules from `file://`.

```sh
npm test
```

The tests check the formulas against the published numbers, that every plan adds up to its goal through any drag, that fuel never leaves the range from empty to full, that every challenge starts unsolved and can be won, and that bad files and bad addresses are refused.

## Sources

- Minetti AE, Moia C, Roi GS, Susta D, Ferretti G. [Energy cost of walking and running at extreme uphill and downhill slopes](https://doi.org/10.1152/japplphysiol.01177.2001). *J Appl Physiol* 93, 2002.
- van Loon LJC and others. [The effects of increasing exercise intensity on muscle fuel utilisation in humans](https://doi.org/10.1111/j.1469-7793.2001.00295.x). *J Physiol* 536, 2001.
- Gollnick PD, Piehl K, Saltin B. [Selective glycogen depletion pattern in human muscle fibres](https://doi.org/10.1113/jphysiol.1974.sp010639). *J Physiol* 241, 1974.
- Rapoport BI. [Metabolic factors limiting performance in marathon runners](https://doi.org/10.1371/journal.pcbi.1000960). *PLoS Comput Biol* 6, 2010.
- Daniels J, Gilbert J. *Oxygen Power: Performance Tables for Distance Runners*, 1979.

## License

[MIT](LICENSE) © Mann Patel. three.js is under the [MIT License](vendor/three/LICENSE). The Manrope typeface is under the [SIL Open Font License](fonts/OFL.txt).
