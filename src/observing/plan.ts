import { altAzOf, getBody } from '@/astro';
import { starhops } from '@/content';
import type { Catalog } from '@/data/catalog';
import { BORTLE, type Observer, type ResolvedTarget } from '@/types';
import { compassWord } from '@/lib/format';
export type Gear = 'Naked eye' | 'Binoculars' | 'Telescope';
export function position(t: ResolvedTarget, time: Date, obs: Observer) {
  const p = t.body ? getBody(t.body, time, obs) : altAzOf(t.ra, t.dec, time, obs);
  const mag = t.star?.mag ?? t.dso?.mag ?? ('mag' in p ? Number(p.mag) : 0);
  return { alt: p.alt, az: p.az, mag, dir: compassWord(p.az) };
}
export function equipment(t: ResolvedTarget, mag: number, limit: number): Gear {
  if (t.dso?.equip === 'small-telescope' || t.dso?.equip === 'telescope' || mag > limit + 2.5) return 'Telescope';
  if (t.dso?.equip === 'binoculars' || mag > limit) return 'Binoculars';
  return 'Naked eye';
}
export function routesTo(c: Catalog, ref: string) {
  return starhops
    .filter((h) => c.resolve(h.to)?.ref === ref || c.resolve(h.path[h.path.length - 1])?.ref === ref)
    .sort((a, b) => a.rank - b.rank);
}
export function usableHop(c: Catalog, ref: string, date: Date, observer: Observer, limit: number) {
  return routesTo(c, ref).find((h) =>
    h.path.every((r) => {
      const t = c.resolve(r);
      return t && position(t, date, observer).alt >= 8 && (t.star?.mag ?? 0) <= limit;
    }),
  );
}
const gearOrder: Gear[] = ['Naked eye', 'Binoculars', 'Telescope'];
export function recommendations(c: Catalog, obs: Observer, date: Date, gear: Gear, sky: number, minutes: number) {
  const end = new Date(+date + minutes * 60000);
  if ([date, end].some((d) => getBody('Sun', d, obs).alt > -6)) return [];
  const limit = BORTLE[sky - 1].limitingMag;
  const refs = [
    ...c.stars.filter((s) => s.name && s.mag < 2.8).map((s) => 'star:' + s.id),
    ...['Venus', 'Mars', 'Jupiter', 'Saturn', 'Moon', 'Uranus', 'Neptune'].map((s) => 'body:' + s),
    ...['M31', 'M42', 'M44', 'M45', 'M13', 'M57', 'M27', 'M7', 'M8', 'M22', 'M35', 'M11', 'M6', 'M41'].map(
      (s) => 'dso:' + s,
    ),
  ];
  const list = refs
    .flatMap((ref) => {
      const t = c.resolve(ref, { date, observer: obs });
      if (!t) return [];
      const p = position(t, date, obs),
        min = Math.min(p.alt, position(t, end, obs).alt);
      if (min < 18 || p.alt > 86) return [];
      const need = equipment(t, p.mag, limit);
      if (gearOrder.indexOf(need) > gearOrder.indexOf(gear)) return [];
      if (t.dso && (gear === 'Naked eye' || sky >= 8 || (sky >= 6 && t.dso.type === 'galaxy'))) return [];
      const hop = t.star ? usableHop(c, t.ref, date, obs, limit) : undefined;
      const score =
        Math.min(60, min) * 0.42 -
        Math.max(-1.5, p.mag) * 3 +
        (hop ? 10 : 0) +
        (t.name === 'Polaris' && hop ? 24 : 0) +
        (t.body ? 10 : 0) +
        (t.dso && gear !== 'Naked eye' ? 36 : 0) +
        (gear === need && gear !== 'Naked eye' ? 12 : 0);
      const reason = hop
        ? 'Guided star-hop'
        : t.dso
          ? 'Deep-sky target'
          : t.body
            ? 'Solar system'
            : p.mag < 1
              ? 'Bright star'
              : 'Clear of the horizon';
      return [{ ref: t.ref, name: t.name, kind: t.kind, score, need, reason, ...p }];
    })
    .sort((a, b) => b.score - a.score);
  const best = list.slice(0, 1);
  for (const x of list) if (best.length < 3 && !best.some((b) => b.kind === x.kind)) best.push(x);
  for (const x of list) if (best.length < 3 && !best.includes(x)) best.push(x);
  return best;
}
