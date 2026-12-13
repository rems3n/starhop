import { fovScale, type Mat3 } from './camera';
import type { FrameParams } from './renderer';

/** Software path. Share the same camera, star vectors, magnitude cut, overlays and hit testing. */
export function drawBasic(
  g: CanvasRenderingContext2D,
  f: FrameParams,
  stars: Float32Array[],
  lines: Float32Array[],
  up: Mat3,
) {
  const { width: w, height: h, dpr, eqj: m, hor, layers: L } = f;
  const s = fovScale(f.fov, h),
    cx = w / 2,
    cy = h / 2;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, f.day > 0.45 ? '#244d83' : '#080e1b');
  bg.addColorStop(1, f.day > 0.45 ? '#88aeda' : '#202b3a');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  function project(d: Float32Array, i: number, a = m) {
    const x = d[i],
      y = d[i + 1],
      z = d[i + 2],
      depth = a[6] * x + a[7] * y + a[8] * z;
    if (depth < f.zClip || (L.ground && (a === hor ? z : up[6] * x + up[7] * y + up[8] * z) < 0)) return;
    const k = s / (1 + depth);
    return [cx + k * (a[0] * x + a[1] * y + a[2] * z), cy - k * (a[3] * x + a[4] * y + a[5] * z)];
  }
  function trace(d: Float32Array, color: string, a = m) {
    g.strokeStyle = color;
    g.beginPath();
    for (let i = 0; i < d.length; i += 6) {
      const p = project(d, i, a),
        q = project(d, i + 3, a);
      if (p && q) {
        g.moveTo(p[0], p[1]);
        g.lineTo(q[0], q[1]);
      }
    }
    g.stroke();
  }
  if (L.equatorialGrid) trace(lines[1], '#8399b34a');
  if (L.azimuthalGrid) trace(lines[1], '#8399b34a', hor);
  if (L.ecliptic) trace(lines[2], '#ffcd7399');
  if (L.constellationBoundaries) trace(lines[3], '#ffd77255');
  if (L.constellationLines) trace(lines[0], '#8fc9ff88');
  for (const d of stars)
    for (let i = 0; i < d.length; i += 7) {
      const mag = d[i + 3];
      if (mag > f.starLimit) break;
      const p = project(d, i);
      if (!p || p[0] < -5 || p[0] > w + 5 || p[1] < -5 || p[1] > h + 5) continue;
      g.fillStyle = d[i + 6] < 0.64 ? '#ffd4a2' : '#e8f5ff';
      g.globalAlpha = Math.min(1, 0.5 + (f.starLimit - mag) * 0.25);
      g.beginPath();
      g.arc(p[0], p[1], Math.max(0.65, 2.55 - mag * 0.34), 0, 2 * Math.PI);
      g.fill();
    }
  g.globalAlpha = 1;
  if (L.planets)
    for (const b of f.bodies)
      if (b.visible) {
        const x = (b.x - cx) / s,
          y = (cy - b.y) / s;
        if (L.ground && 2 * x * hor[2] + 2 * y * hor[5] + (1 - x * x - y * y) * hor[8] < 0) continue;
        g.fillStyle = b.type === 2 ? '#fff7ec' : '#ffdb96';
        g.beginPath();
        g.arc(b.x, b.y, b.r, 0, 2 * Math.PI);
        g.fill();
      }
  if (L.horizon) {
    const d = new Float32Array(360 * 6);
    for (let i = 0; i < 720; i++) {
      const a = (Math.ceil(i / 2) * Math.PI) / 180;
      d[3 * i] = Math.cos(a);
      d[3 * i + 1] = Math.sin(a);
    }
    trace(d, '#c2daea99', hor);
  }
}
