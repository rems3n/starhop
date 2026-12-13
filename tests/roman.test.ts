import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { buildCatalog } from '@/data/catalog';
import { roman } from '@/data/roman';

const read = (name: string) => JSON.parse(readFileSync('public/data/' + name + '.json', 'utf8'));
const raw = { stars: read('stars'), dsos: read('dsos'), constellations: read('constellations'), images: read('images') };
const catalog = buildCatalog(raw);

describe('Roman first images', () => {
  it('ships the six infrared fields and coronagraph movie with working target references', () => {
    expect(roman.filter(image => !image.video)).toHaveLength(6);
    expect(roman.filter(image => image.video)).toHaveLength(1);
    for (const image of roman) {
      const target = catalog.resolve(image.target);
      expect(target).toBeTruthy();
      expect(catalog.imagesFor(target!.ref)[0]).toEqual(image);
      expect(image.sourceUrl).toMatch(/^https:\/\/science\.nasa\.gov\//);
      for (const file of [image.file, image.video].filter(Boolean)) {
        expect(statSync('public/' + file).size).toBeGreaterThan(10000);
      }
    }
  });
  it('preserves existing galleries without duplicating or mutating the source', () => {
    expect(catalog.imagesFor('dso:NGC1976').slice(1)).toEqual(raw.images['dso:M42']);
    expect(buildCatalog(raw).imagesFor('dso:M42')).toEqual(catalog.imagesFor('dso:M42'));
    expect(catalog.imagesFor('star:Merak')).toEqual([]);
  });
});
