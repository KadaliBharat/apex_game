/**
 * Pure drivetrain RPM & 6-speed transmission helper shared by physics & unit tests.
 */
export function computeGearAndRpm(speedMs, spec, isBoosting = false) {
  const absSpeed = Math.abs(speedMs);
  if (speedMs < -1.2) {
    return {
      gear: 'R',
      rpm: Math.min(spec.redlineRpm, 1300 + absSpeed * 220),
    };
  }
  const top = Math.max(40, spec.maxSpeedMs);
  const thresholds = [0, 12, 24, 38, 52, 64];
  let gear = 1;
  for (let g = 1; g < thresholds.length; g += 1) {
    if (absSpeed >= thresholds[g]) gear = g + 1;
  }

  const prevT = gear === 1 ? 0 : thresholds[gear - 1];
  const nextT = gear < thresholds.length ? thresholds[gear] : top;
  const band = Math.max(8, nextT - prevT);
  const frac = Math.min(1, Math.max(0, (absSpeed - prevT) / band));

  const floorRpm = gear === 1 ? 1400 : 5000;
  let rpm = floorRpm + frac * (spec.redlineRpm - floorRpm) + (isBoosting ? 350 : 0);
  if (absSpeed < 1.0) rpm = 950;
  return {
    gear,
    rpm: Math.min(spec.redlineRpm, Math.max(950, Math.round(rpm))),
  };
}
