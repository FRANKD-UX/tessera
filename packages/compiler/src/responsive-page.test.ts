import { describe, expect, it } from 'vitest';
import { validateResponsiveMapping } from '@tessera/ir';
import { responsivePage } from './responsive-page';
import { stringLiteral } from './style-values';
import type { ResponsiveMapping } from '@tessera/ir';

const mapping: ResponsiveMapping = [
  { role: 'mobile', boardId: 'board:mobile', minWidth: 0 },
  { role: 'tablet', boardId: 'board:tablet', minWidth: 768 },
  { role: 'desktop', boardId: 'board:desktop', minWidth: 1200 },
];
const sources = { boards: mapping.map(({ boardId }, index) => ({ id: boardId, root: `root:${index}`, width: [390, 767.999982, 1440][index]! })),
  nodes: mapping.map((_, index) => ({ id: `root:${index}`, flow: {} })) };

describe('explicit viewport composition', () => {
  it('validates authored widths with float rounding and rejects ambiguous or incompatible mappings', () => {
    expect(validateResponsiveMapping(mapping, sources)).toEqual({ ok: true, mapping });
    expect(validateResponsiveMapping([mapping[0], mapping[1]], sources).ok).toBe(false);
    expect(validateResponsiveMapping([mapping[0], mapping[1], { ...mapping[2], boardId: mapping[1]!.boardId }], sources).ok).toBe(false);
    expect(validateResponsiveMapping([mapping[0], { ...mapping[1], minWidth: 900 }, mapping[2]], sources).ok).toBe(false);
    expect(validateResponsiveMapping([mapping[0], { ...mapping[1], minWidth: 1200 }, mapping[2]], sources).ok).toBe(false);
    expect(validateResponsiveMapping(mapping, { ...sources, nodes: sources.nodes.slice(0, 2) }).ok).toBe(false);
  });

  it('shares exact media expressions for CSS and the single mounted composition', () => {
    const { page, css } = responsivePage(mapping, ['return <main/>;', 'return <main/>;', 'return <main/>;'], '', false);
    for (const query of ['(width < 768px)', '(width >= 768px) and (width < 1200px)', '(width >= 1200px)']) {
      expect(page).toContain(`query: ${stringLiteral(query)}`);
      expect(css).toContain(`@media ${query}`);
    }
    expect(page).toContain('switch (useSyncExternalStore(subscribe, currentRange))');
    expect(page).not.toMatch(/window\.location|scale\(/);
  });
});
