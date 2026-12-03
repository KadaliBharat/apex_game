import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SPORTS_CARS, AI_DRIVER_NAMES } from '../src/vehicles/carSpecs.js';
import { evaluateCheckpointStep } from '../src/race/raceManager.js';
import { solveAIControls } from '../src/ai/aiSolver.js';
import { computeGearAndRpm } from '../src/physics/drivetrain.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');

test('all 6 car classes reference existing binary GLB files and complete specs', () => {
  assert.equal(SPORTS_CARS.length, 6);
  assert.equal(AI_DRIVER_NAMES.length, 5);
  for (const car of SPORTS_CARS) {
    assert.ok(car.modelUrl.startsWith('./models/') && car.modelUrl.endsWith('.glb'));
    const diskPath = path.join(publicDir, car.modelUrl.replace('./', ''));
    assert.ok(fs.existsSync(diskPath), `Missing model file: ${diskPath}`);
    assert.ok(car.massKg > 900 && car.engineForce > 2000);
  }
});

test('checkpoint logic requires ordered sector progression before counting a lap', () => {
  // Attempt to reverse across finish line on lap 1 should NOT complete lap
  const cheatRes = evaluateCheckpointStep({
    sampleIndex: 358,
    finishSampleIdx: 0,
    sampleCount: 360,
    checkpointCount: 6,
    currentNextCp: 1,
    currentLap: 1,
    totalLaps: 3,
  });
  assert.equal(cheatRes.completedLap, false);
  assert.equal(cheatRes.lap, 1);

  // Valid sequential sector sweep 1 -> 2 -> 3 -> 4 -> 5 -> finish
  let nextCp = 1;
  let lap = 1;
  for (const sampleIndex of [65, 125, 185, 245, 305]) {
    const step = evaluateCheckpointStep({
      sampleIndex,
      finishSampleIdx: 0,
      sampleCount: 360,
      checkpointCount: 6,
      currentNextCp: nextCp,
      currentLap: lap,
      totalLaps: 3,
    });
    nextCp = step.nextCp;
    assert.equal(step.completedLap, false);
  }
  assert.equal(nextCp, 6);

  const finishStep = evaluateCheckpointStep({
    sampleIndex: 2,
    finishSampleIdx: 0,
    sampleCount: 360,
    checkpointCount: 6,
    currentNextCp: nextCp,
    currentLap: lap,
    totalLaps: 3,
  });
  assert.equal(finishStep.completedLap, true);
  assert.equal(finishStep.lap, 2);
  assert.equal(finishStep.finishedRace, false);
});

test('AI solver steers toward target and brakes cleanly ahead of tight hairpins', () => {
  // Target to the left (+X when heading +Z) at high approach speed before sharp corner
  const sharpCorner = solveAIControls({
    posX: 0,
    posZ: 0,
    fwdX: 0,
    fwdZ: 1,
    speedMs: 55,
    targetX: 8,
    targetZ: 20,
    maxCornerCurvature: 0.045,
    maxSpeedMs: 74,
    aggression: 0.95,
  });
  assert.ok(sharpCorner.steer > 0.2, 'AI should steer left (+steer) toward +X target');
  assert.ok(sharpCorner.throttle < 0, 'AI should apply brakes entering sharp hairpin at 55 m/s');

  // Straight high-speed cruise triggers full throttle & nitro
  const straight = solveAIControls({
    posX: 0,
    posZ: 0,
    fwdX: 0,
    fwdZ: 1,
    speedMs: 42,
    targetX: 0,
    targetZ: 25,
    maxCornerCurvature: 0.002,
    maxSpeedMs: 74,
    aggression: 0.95,
  });
  assert.equal(straight.throttle, 1.0);
  assert.equal(straight.nitro, true);
});

test('transmission gear & RPM scale smoothly across speed bands', () => {
  const car = SPORTS_CARS[0];
  const idle = computeGearAndRpm(0, car, false);
  assert.equal(idle.gear, 1);
  assert.equal(idle.rpm, 950);

  const top = computeGearAndRpm(70, car, false);
  assert.equal(top.gear, 6);
  assert.ok(top.rpm <= car.redlineRpm && top.rpm > 6500);

  const rev = computeGearAndRpm(-8, car, false);
  assert.equal(rev.gear, 'R');
});
