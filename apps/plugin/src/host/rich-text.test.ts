import { describe, expect, it } from 'vitest';
import type { Text } from '@penpot/plugin-types';
import { readRichText, readSvgBaselines } from './rich-text';

describe('public typed text ranges', () => {
  it('reconstructs complete UTF-16 runs and paragraph boundaries from mixed styles', () => {
    const characters = 'Bold italic\nNext paragraph';
    const text = {
      growType: 'fixed', verticalAlign: 'center', align: 'left',
      getRange(start: number, end: number) {
        const bold = end <= 4;
        const italic = start >= 5 && end <= 11;
        return { characters: characters.slice(start, end), align: start >= 12 ? 'right' : 'left', fontId: 'sourcesanspro',
          fontFamily: 'sourcesanspro', fontWeight: start < 4 && end > 4 ? 'mixed' : bold ? '700' : '400',
          fontStyle: start < 5 && end > 5 && end <= 11 ? 'mixed' : italic ? 'italic' : 'normal',
          fontSize: '16', lineHeight: '1.25', letterSpacing: '0.5', direction: null, textTransform: null,
          textDecoration: italic ? 'underline' : 'none', fills: [{ fillColor: bold ? '#845130' : '#243c33' }] };
      },
    } as unknown as Text;
    const result = readRichText(text, characters);
    expect(result?.verticalAlign).toBe('center');
    expect(result?.paragraphs.map(p => [p.start, p.end, p.align])).toEqual([[0, 11, 'left'], [12, characters.length, 'right']]);
    expect(result?.paragraphs[0]?.runs.map(r => [r.start, r.end, r.fontWeight, r.fontStyle, r.decoration, r.color])).toEqual([
      [0, 4, 700, 'normal', 'none', '#845130'], [4, 5, 400, 'normal', 'none', '#243c33'], [5, 11, 400, 'italic', 'underline', '#243c33'],
    ]);
  });

  it('recognizes native line positions only when SVG text matches the captured content', () => {
    const svg = '<svg><text transform="translate(-20 -100)" y="118">First</text><text transform="translate(-20 -100)" y="118"> line</text><text transform="translate(-20 -100)" y="138">Second line</text></svg>';
    const bytes = new TextEncoder().encode(svg);
    expect(readSvgBaselines(bytes, 'First line\nSecond line')).toEqual([18, 38]);
    expect(readSvgBaselines(bytes, 'Changed text')).toBeUndefined();
  });
});
