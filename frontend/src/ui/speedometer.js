export const MAX_SPEEDO_KMH = 320;
const START_ANGLE = (135 * Math.PI) / 180; // bottom-left ~225 deg math space
const SWEEP_ANGLE = (270 * Math.PI) / 180; // 270 deg clockwise sweep to bottom-right

/**
 * Computes normalized analog speedometer & tachometer needle angles and labels.
 * Pure helper exported for unit testing and canvas rendering.
 */
export function computeAnalogDialState({
  speedMs = 0,
  rpm = 1000,
  redlineRpm = 8500,
  gear = 1,
} = {}) {
  const safeSpeedMs = Number.isFinite(speedMs) ? Math.max(0, speedMs) : 0;
  const kmhExact = safeSpeedMs * 3.6;
  const kmhClamped = Math.min(MAX_SPEEDO_KMH, kmhExact);
  const speedFraction = kmhClamped / MAX_SPEEDO_KMH;
  const needleAngleRad = START_ANGLE + speedFraction * SWEEP_ANGLE;

  const safeRedline = Math.max(4000, Number(redlineRpm) || 8500);
  const safeRpm = Number.isFinite(rpm) ? Math.max(0, Math.min(safeRedline * 1.05, rpm)) : 950;
  const rpmFraction = Math.max(0, Math.min(1, safeRpm / safeRedline));

  let gearLabel = '1';
  if (typeof gear === 'string') {
    gearLabel = gear;
  } else if (gear < 0) {
    gearLabel = 'R';
  } else if (gear === 0) {
    gearLabel = 'N';
  } else {
    gearLabel = String(gear);
  }

  return {
    kmh: Math.round(kmhExact),
    kmhClamped,
    speedFraction,
    needleAngleRad,
    rpmFraction,
    rpmThousands: (safeRpm / 1000).toFixed(1),
    gearLabel,
    nearRedline: rpmFraction >= 0.86,
  };
}

/**
 * Draws a crisp circular motorsport analog speedometer + outer RPM arc onto a 2D canvas.
 */
export function renderAnalogSpeedometer(canvas, telemetry) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const radius = Math.min(w, h) * 0.46;

  const state = computeAnalogDialState(telemetry);

  ctx.clearRect(0, 0, w, h);

  // Outer machined dial bezel & recessed dark motorsport face
  const faceGrad = ctx.createRadialGradient(cx, cy - radius * 0.15, radius * 0.1, cx, cy, radius);
  faceGrad.addColorStop(0, 'rgba(20, 29, 46, 0.94)');
  faceGrad.addColorStop(0.84, 'rgba(9, 13, 22, 0.96)');
  faceGrad.addColorStop(1, 'rgba(4, 7, 13, 0.98)');

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = faceGrad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.stroke();

  // Outer RPM track & active illuminated arc
  const rpmRadius = radius * 0.91;
  ctx.beginPath();
  ctx.arc(cx, cy, rpmRadius, START_ANGLE, START_ANGLE + SWEEP_ANGLE);
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.stroke();

  if (state.rpmFraction > 0.01) {
    const rpmEnd = START_ANGLE + state.rpmFraction * SWEEP_ANGLE;
    const rpmColor =
      state.rpmFraction > 0.88
        ? '#ef4444'
        : state.rpmFraction > 0.68
          ? '#f59e0b'
          : '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx, cy, rpmRadius, START_ANGLE, rpmEnd);
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.strokeStyle = rpmColor;
    ctx.stroke();
  }

  // Speedometer graduations (0 .. 320 km/h, every 10 km/h minor, every 40 km/h numeric label)
  const tickOuter = radius * 0.81;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(11, Math.round(radius * 0.125))}px "Barlow Condensed", sans-serif`;

  for (let spd = 0; spd <= MAX_SPEEDO_KMH; spd += 10) {
    const frac = spd / MAX_SPEEDO_KMH;
    const ang = START_ANGLE + frac * SWEEP_ANGLE;
    const isMajor = spd % 40 === 0;
    const isMid = spd % 20 === 0;
    const len = isMajor ? radius * 0.115 : isMid ? radius * 0.075 : radius * 0.045;
    const isDanger = spd >= 260;

    const x1 = cx + Math.cos(ang) * tickOuter;
    const y1 = cy + Math.sin(ang) * tickOuter;
    const x2 = cx + Math.cos(ang) * (tickOuter - len);
    const y2 = cy + Math.sin(ang) * (tickOuter - len);

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = isMajor ? 2.4 : 1.3;
    ctx.strokeStyle = isDanger ? '#f43f5e' : isMajor ? '#f8fafc' : 'rgba(203, 213, 225, 0.55)';
    ctx.stroke();

    if (isMajor) {
      const lx = cx + Math.cos(ang) * (tickOuter - radius * 0.215);
      const ly = cy + Math.sin(ang) * (tickOuter - radius * 0.215);
      ctx.fillStyle = isDanger ? '#fda4af' : '#e2e8f0';
      ctx.fillText(String(spd), lx, ly);
    }
  }

  // Illuminated crimson racing needle
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.needleAngleRad);
  ctx.shadowColor = 'rgba(225, 29, 72, 0.72)';
  ctx.shadowBlur = 10;

  ctx.beginPath();
  ctx.moveTo(-radius * 0.14, -3.2);
  ctx.lineTo(radius * 0.76, -1.1);
  ctx.lineTo(radius * 0.76, 1.1);
  ctx.lineTo(-radius * 0.14, 3.2);
  ctx.closePath();
  ctx.fillStyle = '#fb7185';
  ctx.fill();
  ctx.restore();

  // Center brushed-aluminum cap hiding needle pivot cleanly below digital speed box
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.11, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e11d48';
  ctx.stroke();

  // Bottom readout inside dial: digital KM/H + Gear badge
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(radius * 0.31)}px "Barlow Condensed", sans-serif`;
  ctx.fillText(String(state.kmh), cx, cy + radius * 0.41);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 ${Math.round(radius * 0.105)}px "Inter", sans-serif`;
  ctx.fillText('KM/H', cx, cy + radius * 0.61);

  // Compact active gear pill directly above center cap
  const pillW = radius * 0.27;
  const pillH = radius * 0.22;
  ctx.fillStyle = state.nearRedline ? 'rgba(225, 29, 72, 0.88)' : 'rgba(245, 158, 11, 0.18)';
  ctx.strokeStyle = state.nearRedline ? '#fda4af' : 'rgba(245, 158, 11, 0.7)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(cx - pillW * 0.5, cy - radius * 0.44, pillW, pillH, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = state.nearRedline ? '#ffffff' : '#fbbf24';
  ctx.font = `900 ${Math.round(radius * 0.16)}px "Barlow Condensed", sans-serif`;
  ctx.fillText(state.gearLabel, cx, cy - radius * 0.33);
}
