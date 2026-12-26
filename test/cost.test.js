import { test } from 'node:test';
import assert from 'node:assert/strict';
import { costOfRunning, gradeFactor } from '../src/core/cost.js';
import { near } from './helpers.js';

test('the slope curve gives the values Minetti 2002 fits', () => {
  assert.equal(costOfRunning(0), 3.6);
  near(costOfRunning(0.1), 5.9682, 1e-4, '10% up');
  near(costOfRunning(-0.1), 2.1517, 1e-4, '10% down');
  // Measured means from the paper: 18.93 J/kg/m at 45% up, and a minimum near 20% down.
  near(costOfRunning(0.45), 18.93, 1, '45% up');
  const grades = Array.from({ length: 91 }, (_, k) => (k - 45) / 100);
  const cheapest = grades.reduce((a, b) => (costOfRunning(b) < costOfRunning(a) ? b : a));
  near(cheapest, -0.2, 0.03, 'cheapest grade');
});

test('uphill costs more than the same downhill gives back', () => {
  for (const g of [0.02, 0.05, 0.1]) assert.ok(gradeFactor(g) - 1 > 1 - gradeFactor(-g));
});

test('grades past the measured range are held at its ends', () => {
  assert.equal(costOfRunning(3), costOfRunning(0.45));
  assert.equal(costOfRunning(-3), costOfRunning(-0.45));
});
