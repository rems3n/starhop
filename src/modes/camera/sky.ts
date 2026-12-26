import { applyMat3, eqjToHorMatrix, horVecToAltAz, raDecToVec, type Vec3 } from '@/astro/frames';
import type { Catalog } from '@/data/catalog';
import type { Observer, ResolvedTarget } from '@/types';
import hops from '@/content/starhops.json';

export type Mark = { ref: string; name: string; v: Vec3; mag: number; kind: ResolvedTarget['kind']; label: boolean };
export type Track = { id: string; name: string; steps: Mark[] };
export type Sky = ReturnType<typeof skyAt>;

export function skyAt(cat: Catalog, observer: Observer, date: Date) {
  const matrix = eqjToHorMatrix(date, observer);
  const vector = (ra: number, dec: number) => applyMat3(matrix, raDecToVec(ra, dec));
  const marks = new Map<string, Mark>();
  function add(t: ResolvedTarget, mag = 0, label = true) {
    const v = vector(t.ra, t.dec);
    const mark = { ref: t.ref, name: t.name, v, mag, kind: t.kind, label };
    if (v[2] >= 0) marks.set(t.ref, mark);
    return mark;
  }
  const figures = new Set(cat.constellations.flatMap((c) => c.figureStars));
  for (const s of cat.stars) {
    if (s.mag > 4.5 && !figures.has(s.id)) continue;
    add(cat.resolve('star:' + s.id)!, s.mag, !!s.name && s.mag <= 3.5);
  }
  const lines: { ref: string; a: Vec3; b: Vec3 }[] = [];
  for (const c of cat.constellations) {
    const ref = 'con:' + c.id;
    const m = add(cat.resolve(ref)!);
    for (const path of c.lines) {
      const points = path.map(([ra, dec]) => vector(ra, dec));
      points.slice(1).forEach((b, i) => {
        const a = points[i];
        if (a[2] < 0 && b[2] < 0) return;
        const cut = (u: Vec3, v: Vec3) => u.map((x, k) => x + ((v[k] - x) * u[2]) / (u[2] - v[2])) as Vec3;
        lines.push({ ref, a: a[2] < 0 ? cut(a, b) : a, b: b[2] < 0 ? cut(b, a) : b });
      });
    }
    // If the label has set, the remaining lines are still tappable.
    if (m.v[2] < 0) {
      const visible = c.figureStars.map((id) => marks.get('star:' + id)).find(Boolean);
      if (visible) marks.set(ref, { ...m, v: visible.v, label: false });
    }
  }
  const body = (name: string) => cat.resolve('body:' + name, { date, observer })!;
  for (const name of ['Moon', 'Venus', 'Jupiter', 'Saturn', 'Mars', 'Mercury']) add(body(name), -2);
  const sun = body('Sun');
  const daylight = horVecToAltAz(vector(sun.ra, sun.dec)).alt > -6;
  const tracks: Track[] = [];
  for (const h of hops) {
    const steps: Mark[] = [];
    for (const ref of h.path) {
      const t = cat.resolve(ref);
      if (!t || !(t.star || t.dso)) break;
      const m = marks.get(t.ref) ?? add(t, t.star?.mag ?? t.dso?.mag ?? 4);
      if (m.v[2] < 0.087) break;
      steps.push(m);
    }
    if (steps.length === h.path.length && steps.length > 1) tracks.push({ id: h.id, name: h.name, steps });
  }
  return { marks, lines, tracks, daylight };
}
