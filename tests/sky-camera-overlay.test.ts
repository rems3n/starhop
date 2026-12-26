import { describe, expect, it } from 'vitest';
import { altAzToHorVec, altAzOf, horVecToAltAz } from '@/astro/frames';
import { correct, focal, lens, level, orientation, reader } from '@/modes/camera/geometry';
import { pick, type Field } from '@/modes/camera/draw';
import { skyAt } from '@/modes/camera/sky';
import { DEFAULT_OBSERVER } from '@/types';
import { learnCatalog } from './learn-catalog';

describe('rear camera projection', () => {
  it('points north at the horizon when upright, with east right and zenith up', () => {
    const p = lens(orientation(0, 90, 0, 0), 400, 800, 400);
    expect(p.project(altAzToHorVec(0, 0))!.y).toBeCloseTo(400);
    expect(p.project(altAzToHorVec(45, 0))!.x).toBeCloseTo(600);
    expect(p.project(altAzToHorVec(0, 45))!.y).toBeCloseTo(0);
    expect(p.project(altAzToHorVec(180, 0))).toBeNull();
    expect(p.guide(altAzToHorVec(90, 0)).angle).toBeCloseTo(90);
  });
  it('accounts for tilt, roll, screen orientation, wrap and alignment', () => {
    const p = orientation(270, 120, 0, 0);
    expect(horVecToAltAz(p.forward).az).toBeCloseTo(90);
    expect(horVecToAltAz(p.forward).alt).toBeCloseTo(30);
    const adjusted = horVecToAltAz(correct(p, -91, 5).forward);
    expect(adjusted.az).toBeCloseTo(359);
    expect(adjusted.alt).toBeCloseTo(35);
    for (const angle of [90, -90]) {
      const rolled = lens(orientation(angle, 0, -angle, angle), 800, 400, 300);
      expect(rolled.project(altAzToHorVec(0, 20))!.y).toBeLessThan(200);
      expect(rolled.project(altAzToHorVec(20, 0))!.x).toBeGreaterThan(400);
    }
    expect(lens(orientation(0, 180, 0, 0), 400, 800, 400).alt).toBeCloseTo(90);
  });
  it('uses actual cover crop and handles a missing video size', () => {
    expect(focal(400, 800, 1080, 1920, 90)).toBeCloseTo(400);
    expect(focal(800, 400, 1920, 1080, 90)).toBeCloseTo(400);
    expect(focal(400, 800, 1920, 1080, 90)).toBeCloseTo(711.111);
    expect(focal(400, 800, 0, 0, 90)).toBeCloseTo(400);
  });
  it('anchors relative iOS readings and gives absolute readings priority', () => {
    const read = reader();
    const e = { alpha: 10, beta: 90, gamma: 0, absolute: false };
    expect(read({ ...e, alpha: null }, 0)).toBeUndefined();
    expect(read(e, 0)?.relative).toBe(true);
    const east = read({ ...e, webkitCompassHeading: 90 }, 0)!;
    expect(east.relative).toBe(false);
    expect(horVecToAltAz(east.pose.forward).az).toBeCloseTo(90);
    expect(horVecToAltAz(read({ ...e, alpha: 20 }, 0)!.pose.forward).az).toBeCloseTo(80);
    expect(horVecToAltAz(read({ ...e, absolute: true, alpha: 180 }, 0)!.pose.forward).az).toBeCloseTo(180);
    expect(read(e, 0)).toBeUndefined();
  });
  it('selects labels, stars and strokes, and ignores empty space', () => {
    const field: Field = {
      dots: [{ ref: 'star:1', name: 'A', kind: 'star', v: [1, 0, 0], label: true, mag: 1, x: 30, y: 20 }],
      lines: [{ ref: 'con:Ori', a: { x: 30, y: 20 }, b: { x: 150, y: 20 } }],
      labels: [{ ref: 'star:1', x: 16, y: 40, w: 60, h: 20 }],
    };
    expect(pick(field, 38, 17)).toBe('star:1');
    expect(pick(field, 80, 23)).toBe('con:Ori');
    expect(pick(field, 50, 50)).toBe('star:1');
    expect(pick(field, 190, 20)).toBe('');
  });
  it('matches the live Brooklyn sky and resolves every guide and every hop stop', () => {
    const cat = learnCatalog(),
      date = new Date('2026-12-27T03:00:00Z');
    const sky = skyAt(cat, DEFAULT_OBSERVER, date);
    expect(sky.daylight).toBe(false);
    const star = cat.resolve('star:Rigel')!;
    const m = sky.marks.get(star.ref)!;
    const p = altAzOf(star.ra, star.dec, date, DEFAULT_OBSERVER);
    expect(lens(level(p.az, p.alt), 400, 800, 400).guide(m.v).distance).toBeLessThan(0.001);
    expect(sky.marks.has('con:Ori')).toBe(true);
    expect(sky.marks.has(cat.resolve('star:Antares')!.ref)).toBe(false);
    expect(sky.tracks.find((t) => t.id === 'belt-to-sirius')?.steps.map((m) => m.name)).toEqual([
      'Mintaka',
      'Alnilam',
      'Alnitak',
      'Sirius',
    ]);
    for (const item of sky.marks.values()) {
      expect(item.v[2]).toBeGreaterThanOrEqual(0);
      expect(cat.resolve(item.ref)).toBeTruthy();
    }
    for (const t of sky.tracks) for (const step of t.steps) expect(sky.marks.has(step.ref)).toBe(true);
  });
});
