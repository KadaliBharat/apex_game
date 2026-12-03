/**
 * Accurate spline-derived 2D track navigation renderer shared by the HUD Minimap
 * and the expandable Full Track Map overlay.
 */

export function computeTrackMapBounds(samples) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const s of samples) {
    if (s.point.x < minX) minX = s.point.x;
    if (s.point.x > maxX) maxX = s.point.x;
    if (s.point.z < minZ) minZ = s.point.z;
    if (s.point.z > maxZ) maxZ = s.point.z;
  }
  return { minX, maxX, minZ, maxZ };
}

export function projectWorldToMap(x, z, bounds, width, height, pad = 22) {
  const spanX = Math.max(1, bounds.maxX - bounds.minX);
  const spanZ = Math.max(1, bounds.maxZ - bounds.minZ);
  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanZ);
  const offsetX = (width - spanX * scale) * 0.5;
  const offsetY = (height - spanZ * scale) * 0.5;
  return {
    x: offsetX + (x - bounds.minX) * scale,
    y: offsetY + (z - bounds.minZ) * scale,
    scale,
  };
}

function hexNumToCss(hex) {
  const n = Number(hex) || 0xe11d48;
  return `#${n.toString(16).padStart(6, '0')}`;
}

export function renderTrackMap(canvas, circuit, snapshot, bounds, { expanded = false } = {}) {
  if (!canvas || !circuit || !snapshot) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const samples = circuit.samples;
  const w = canvas.width;
  const h = canvas.height;
  const pad = expanded ? 48 : 22;

  ctx.clearRect(0, 0, w, h);

  // Circuit outline stroke
  ctx.beginPath();
  samples.forEach((s, i) => {
    const pt = projectWorldToMap(s.point.x, s.point.z, bounds, w, h, pad);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.lineWidth = expanded ? 18 : 11;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.strokeStyle = 'rgba(203, 213, 225, 0.65)';
  ctx.lineWidth = expanded ? 12 : 7;
  ctx.stroke();

  // Track flow direction chevrons evenly around circuit
  const arrowIndices = [15, 75, 135, 195, 255, 315];
  for (const idx of arrowIndices) {
    const s = samples[idx % samples.length];
    const p = projectWorldToMap(s.point.x, s.point.z, bounds, w, h, pad);
    const ang = Math.atan2(s.flatTangent.z, s.flatTangent.x);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.beginPath();
    const sz = expanded ? 7 : 4.5;
    ctx.moveTo(sz, 0);
    ctx.lineTo(-sz * 0.7, -sz * 0.65);
    ctx.lineTo(-sz * 0.3, 0);
    ctx.lineTo(-sz * 0.7, sz * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Start / Finish line perpendicular bar
  const fs = samples[circuit.finishSampleIdx];
  const fPt = projectWorldToMap(fs.point.x, fs.point.z, bounds, w, h, pad);
  const fAng = Math.atan2(fs.right.z, fs.right.x);
  ctx.save();
  ctx.translate(fPt.x, fPt.y);
  ctx.rotate(fAng);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(expanded ? -10 : -7, -2.5, expanded ? 20 : 14, 5);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(expanded ? -5 : -3.5, -2.5, expanded ? 5 : 3.5, 2.5);
  ctx.fillRect(0, 0, expanded ? 5 : 3.5, 2.5);
  ctx.restore();

  // Next Active Checkpoint gate highlight
  const cps = circuit.checkpoints || [];
  const nextCp = cps[snapshot.nextCheckpointIdx % Math.max(1, cps.length)];
  if (nextCp && nextCp.index !== 0) {
    const cPt = projectWorldToMap(nextCp.point.x, nextCp.point.z, bounds, w, h, pad);
    const cAng = Math.atan2(nextCp.right.z, nextCp.right.x);
    ctx.save();
    ctx.translate(cPt.x, cPt.y);
    ctx.rotate(cAng);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(expanded ? -11 : -7, -2.5, expanded ? 22 : 14, 5);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cPt.x, cPt.y, expanded ? 12 : 7, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (expanded) {
      ctx.fillStyle = '#fde68a';
      ctx.font = '700 12px Inter, sans-serif';
      ctx.fillText(`NEXT CP ${nextCp.index}`, cPt.x + 14, cPt.y + 4);
    }
  }

  if (expanded) {
    const labels = [
      [samples[58], 'TURN 1'],
      [samples[120], 'ESSES'],
      [samples[185], 'HAIRPIN'],
      [samples[265], 'WEST BOWL'],
      [samples[345], 'PIT STRAIGHT'],
    ];
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.font = '700 11px Inter, sans-serif';
    for (const [s, txt] of labels) {
      const pt = projectWorldToMap(s.point.x, s.point.z, bounds, w, h, pad);
      ctx.fillText(txt, pt.x + 10, pt.y - 10);
    }
  }

  // Draw AI racers first, then Player on top with heading chevron
  const racers = snapshot.standings || [];
  for (const r of racers) {
    if (r.isPlayer || !r.vehicle?.chassisBody) continue;
    const pos = r.vehicle.chassisBody.translation();
    const pt = projectWorldToMap(pos.x, pos.z, bounds, w, h, pad);
    const col = hexNumToCss(r.paintHex);

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, expanded ? 7 : 5, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    if (expanded) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 11px Inter, sans-serif';
      ctx.fillText(`P${r.rank} ${r.name}`, pt.x + 10, pt.y + 4);
    }
  }

  const player = snapshot.playerRacer;
  if (player?.vehicle?.chassisBody) {
    const pos = player.vehicle.chassisBody.translation();
    const q = player.vehicle.chassisBody.rotation();
    const fwdX = 2 * (q.x * q.z + q.w * q.y);
    const fwdZ = 1 - 2 * (q.x * q.x + q.y * q.y);
    const pt = projectWorldToMap(pos.x, pos.z, bounds, w, h, pad);
    const headingAng = Math.atan2(fwdZ, fwdX);
    const col = hexNumToCss(player.paintHex);

    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(headingAng);
    const sz = expanded ? 12 : 8.5;
    ctx.beginPath();
    ctx.moveTo(sz, 0);
    ctx.lineTo(-sz * 0.75, -sz * 0.7);
    ctx.lineTo(-sz * 0.35, 0);
    ctx.lineTo(-sz * 0.75, sz * 0.7);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.restore();

    if (expanded) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 12px Inter, sans-serif';
      ctx.fillText(`P${player.rank} YOU`, pt.x + 14, pt.y + 4);
    }
  }
}
