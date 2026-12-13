import { describe, expect, it } from 'vitest';
import { learnCatalog } from './learn-catalog';
import { searchCities } from '@/modes/explore/cities';
import { position, recommendations, usableHop } from '@/observing/plan';
import { calendarText } from '@/observing/notebook';

const catalog = learnCatalog();
const ny = searchCities('Brooklyn')[0],
  au = searchCities('Sydney')[0];
const night = new Date('2026-12-14T02:30:00Z');

describe('Planning a field session', () => {
  it.each(['NYC', 'New York', 'New York, NY', 'New York City'])('finds %s', (q) => {
    expect(searchCities(q)[0]?.name).toBe('New York City');
  });
  it.each(['M31', 'M 31', 'Messier 31'])('recognizes %s', (q) => {
    expect(catalog.search(q)[0].dso?.messier).toBe(31);
  });
  it('uses the local horizon and checks the whole path', () => {
    const t = catalog.search('North Star')[0];
    expect(t.ref).toBe('star:11734');
    expect(position(t, night, ny).alt).toBeGreaterThan(39);
    expect(position(t, night, au).alt).toBeLessThan(0);
    expect(usableHop(catalog, t.ref, night, ny, 5)?.id).toBe('pointers-to-polaris');
    expect(usableHop(catalog, t.ref, night, au, 5)).toBeUndefined();
  });
  it('shows no daylight picks and respects the gear and remaining window', () => {
    expect(recommendations(catalog, ny, new Date('2026-12-13T17:00Z'), 'Naked eye', 6, 30)).toEqual([]);
    const picks = recommendations(catalog, ny, night, 'Naked eye', 6, 60);
    expect(picks.length).toBe(3);
    for (const pick of picks) {
      expect(pick.need).toBe('Naked eye');
      expect(position(catalog.resolve(pick.ref)!, new Date(+night + 3600000), ny).alt).toBeGreaterThanOrEqual(18);
    }
  });
  it('uses the actual planned duration and escapes calendar text', () => {
    const text = calendarText({
      name: 'A, B\nC',
      ref: 'star:11734',
      tz: ny.tz,
      at: +night,
      outcome: 'Saved',
      minutes: 10,
    });
    expect(text).toContain('DTSTART:20261214T023000Z\r\nDTEND:20261214T024000Z');
    expect(text).toContain('SUMMARY:A\\, B C');
  });
});

import { weeklyRecall } from '@/observing/recall';
it('separates same-day practice, assisted return, independent recall and late attempts', () => {
  const day = 86400000;
  const start = +new Date(2026, 11, 10, 14);
  const attempt = { id: 'polaris', at: start + 1000, correct: true, hint: false };
  const score = (...attempts: (typeof attempt)[]) => weeklyRecall({ polaris: start }, attempts, start + day)[0];
  expect(score(attempt)).toMatchObject({ returned: false, recalled: false, due: true });
  expect(score({ ...attempt, at: start + day, hint: true })).toMatchObject({
    returned: true,
    recalled: false,
    due: true,
  });
  expect(score({ ...attempt, at: start + day })).toMatchObject({ returned: true, recalled: true, due: false });
  expect(weeklyRecall({ polaris: start }, [{ ...attempt, at: start + day * 8 }], start + day * 8)[0]).toMatchObject({
    returned: false,
    recalled: false,
    due: false,
  });
});
