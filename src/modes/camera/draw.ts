import { altAzToHorVec } from '@/astro/frames';
import { lens, type Point } from './geometry';
import type { Mark, Sky } from './sky';

type Box = { x: number; y: number; w: number; h: number; ref: string };
type Dot = Mark & Point;
type Line = { a: Point; b: Point; ref: string };
export type Field = { dots: Dot[]; labels: Box[]; lines: Line[] };

export function pick(field: Field, x: number, y: number) {
  const label = field.labels.find((b) => x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 5 && y <= b.y + b.h + 5);
  let ref = '',
    best = 21;
  for (const p of field.dots) {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < best) {
      ref = p.ref;
      best = d;
    }
  }
  if (best < 7) return ref;
  if (label) return label.ref;
  if (ref) return ref;
  best = 13;
  for (const { a, b, ref: id } of field.lines) {
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(x - a.x - t * dx, y - a.y - t * dy);
    if (d < best) {
      ref = id;
      best = d;
    }
  }
  return ref;
}

export function draw(
  ctx: CanvasRenderingContext2D,
  sky: Sky,
  camera: ReturnType<typeof lens>,
  w: number,
  h: number,
  focus: string,
  names: boolean,
  figures: boolean,
  red: boolean,
  video: boolean,
): Field {
  const { project } = camera;
  const dots: Dot[] = [],
    lines: Line[] = [],
    labels: Box[] = [];
  const cyan = red ? '#ff7866' : '#7ae9ff',
    gold = red ? '#ffa080' : '#ffcf75';
  const white = red ? '#ff9885' : '#f2f8ff';
  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = 'round';
  const line = (a: Point, b: Point) => {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  const ring = (p: Point, r: number, fill = false) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    if (fill) ctx.fill();
    else ctx.stroke();
  };
  const inside = ({ x, y }: Point) => x >= 0 && y >= 0 && x <= w && y <= h;
  ctx.strokeStyle = cyan + '99';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 6]);
  for (let az = 0; az < 360; az += 10) {
    const a = project(altAzToHorVec(az, 0)),
      b = project(altAzToHorVec(az + 10, 0));
    if (a && b) line(a, b);
  }
  ctx.setLineDash([]);
  if (figures)
    for (const l of sky.lines) {
      const a = project(l.a),
        b = project(l.b);
      if (!a || !b || Math.max(a.x, b.x) < 0 || Math.max(a.y, b.y) < 0 || Math.min(a.x, b.x) > w || Math.min(a.y, b.y) > h)
        continue;
      const active = l.ref === focus;
      lines.push({ ref: l.ref, a, b });
      ctx.strokeStyle = active ? gold : cyan + (video ? 'a0' : '78');
      ctx.lineWidth = active ? 2 : 1.15;
      line(a, b);
    }
  const anchors: Dot[] = [];
  for (const m of sky.marks.values()) {
    const p = project(m.v);
    if (!p || !inside(p)) continue;
    const dot = { ...m, ...p };
    if (m.ref === focus) {
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = gold;
      ring(p, 15);
    }
    if (m.kind === 'constellation') {
      if (figures && m.label) anchors.push(dot);
      continue;
    }
    dots.push(dot);
    const r = Math.max(1.2, 3.6 - m.mag * 0.58);
    ctx.fillStyle = m.kind === 'star' ? white : gold;
    ctx.strokeStyle = ctx.fillStyle;
    if (video || m.kind === 'dso') {
      ctx.lineWidth = m.mag < 2 ? 1.6 : 1;
      ring(p, r + 1.8);
    } else {
      ctx.shadowBlur = m.mag < 2.5 ? 9 : 0;
      ctx.shadowColor = ctx.fillStyle;
      ring(p, r, true);
      ctx.shadowBlur = 0;
    }
  }
  const priority = (m: Mark) => (m.ref === focus ? -10 : m.kind === 'constellation' ? -3 : m.mag);
  const targets = [...anchors, ...dots]
    .filter((m) => (names && m.label) || m.ref === focus)
    .sort((a, b) => priority(a) - priority(b));
  for (const m of targets) {
    const con = m.kind === 'constellation',
      active = m.ref === focus;
    const text = con ? m.name.toUpperCase() : m.name;
    ctx.font = con ? '600 14px "Saira Condensed",sans-serif' : '500 13px "Inter Variable",sans-serif';
    const width = ctx.measureText(text).width + 12;
    const x = Math.max(4, Math.min(w - width - 4, m.x - width / 2));
    const ys = con ? [m.y - 11, m.y - 36, m.y + 13] : [m.y + 11, m.y - 33];
    for (const y of ys) {
      if (
        y < 60 ||
        y + 22 > h - 62 ||
        labels.some((b) => x < b.x + b.w + 7 && x + width > b.x - 7 && y < b.y + b.h + 9 && y + 22 > b.y - 9)
      )
        continue;
      if (!active && dots.some((d) => d.x > x - 3 && d.x < x + width + 3 && d.y > y - 4 && d.y < y + 26)) continue;
      labels.push({ ref: m.ref, x, y, w: width, h: 22 });
      ctx.fillStyle = video ? '#050b13bd' : '#07111bd9';
      ctx.beginPath();
      ctx.roundRect(x, y, width, 22, 5);
      ctx.fill();
      ctx.fillStyle = active ? gold : con ? cyan : white;
      ctx.fillText(text, x + 6, y + 16);
      break;
    }
  }
  ctx.strokeStyle = white + 'b0';
  ctx.lineWidth = 1;
  const x = w / 2,
    y = h / 2;
  for (const d of [-1, 1]) {
    line({ x: x + 7 * d, y }, { x: x + 14 * d, y });
    line({ x, y: y + 7 * d }, { x, y: y + 14 * d });
  }
  const goal = sky.marks.get(focus);
  if (goal) {
    const g = camera.guide(goal.v);
    if (g.distance > 3) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((g.angle * Math.PI) / 180);
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.lineTo(7, -28);
      ctx.lineTo(0, -32);
      ctx.lineTo(-7, -28);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  return { dots, lines, labels };
}
