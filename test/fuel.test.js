import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ABSORB, carbBurn, carbShare, emptyEffort, GEL, holdable, MASS, STORE, topPower, WALL_EFFORT } from '../src/core/fuel.js';
import { MEASURED } from '../src/content/measured.js';
import { near } from './helpers.js';

test('the carbohydrate share stays within one standard error of the measured means', () => {
  for (const { effort, share, spread } of MEASURED) near(carbShare(effort), share, spread, `share at ${effort}`);
});

test('burning climbs with effort about as steeply as Gollnick 1974 found', () => {
  const burn = (effort) => carbBurn(effort, 1);
  near(burn(0.64) / burn(0.31), 2.7, 0.3, '64% against 31%');
  near(burn(0.84) / burn(0.31), 7.4, 1, '84% against 31%');
});

test('the tank and the gels hold what the page says', () => {
  near((STORE * MASS) / 4184, 1600, 1e-6, 'kcal in the tank');
  near((GEL * MASS) / 4184, 100, 1e-6, 'kcal in a gel');
  near((ABSORB * MASS * 3600) / 4184 / 4, 60, 1e-6, 'grams an hour');
});

test('an empty runner drops to half effort, or a little more while a gel arrives', () => {
  for (const vo2max of [40, 50, 70]) {
    const power = topPower(vo2max);
    assert.equal(emptyEffort(0, power), WALL_EFFORT);
    const fed = emptyEffort(ABSORB, power);
    assert.ok(fed >= WALL_EFFORT && fed < 0.62);
    if (fed > WALL_EFFORT) near(carbBurn(fed, power), ABSORB, 1e-6, 'burn matches supply');
  }
});

test('long races can only be held at a smaller share of VO2max', () => {
  near(holdable(3 * 3600), 0.82, 0.01, 'three hours');
  assert.ok(holdable(3600) > holdable(7200) && holdable(7200) > holdable(14400));
});
