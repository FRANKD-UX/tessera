import { describe, expect, it } from 'vitest';
import { inkCoverage } from './ink-coverage';

describe('linear-light ink coverage', () => {
  it('retains exact endpoints and interpolates monotonically according to backdrop contrast', () => {
    const light = inkCoverage('#ffffff', '#000000')!.table.split(' ').map(Number);
    const dark = inkCoverage('#000000', '#ffffff')!.table.split(' ').map(Number);
    for (const table of [light, dark]) {
      expect(table[0]).toBe(0);
      expect(table.at(-1)).toBe(1);
      expect(table).toEqual([...table].sort((a, b) => a - b));
    }
    expect(light[16]).toBeCloseTo(.735357, 5);
    expect(dark[16]).toBeCloseTo(.264643, 5);
    expect(inkCoverage('#ffffff', '#fefefe')).toBeUndefined();
    expect(inkCoverage('transparent', '#ffffff')).toBeUndefined();
  });
});
