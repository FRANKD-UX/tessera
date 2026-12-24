import { describe, expect, it } from 'vitest';
import { singleLineBaseline } from './typography';

describe('qualified Source Sans Pro WebGL baseline', () => {
  it.each([
    [12, 1.2, 15.54, 11], [13, 1.2, 16.84, 12], [14, 1.2, 18.12, 13],
    [19, 1.2, 24.60, 17], [66, 1.2, 85.46, 60], [92, 1.2, 119.14, 83],
    [24, 1, 31.08, 19], [24, 1.5, 31.08, 25],
  ])('places size %s and line-height %s at the rounded baseline', (size, lineHeight, measured, expected) => {
    expect(singleLineBaseline(size, lineHeight, measured)).toBe(expected);
  });

  it('does not use the anchor for missing, multiline or subpixel line bounds', () => {
    expect(singleLineBaseline(14, 1.2, 0)).toBeUndefined();
    expect(singleLineBaseline(14, 1.2, 34.92)).toBeUndefined();
    expect(singleLineBaseline(14, 0.05, 18.12)).toBeUndefined();
  });
});
