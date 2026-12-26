import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { DesignIR, Node, TokenCatalog, TokenDefinition } from '@tessera/ir';
import { parseIR } from '@tessera/ir';
import { compile } from './index';
import { compileTokens, tokenIdentifier } from './tokens';

const token = (name: string, value: string, type = 'color'): TokenDefinition => ({ id: name.replace(/\W/g, '-'), name, type, value });
const fixture = (sets: TokenCatalog['sets'], themes: TokenCatalog['themes'] = []): Pick<DesignIR, 'boards' | 'nodes' | 'tokens'> => ({
  boards: [{ id: 'board', root: 'node', pageId: 'page', width: 100, height: 100 }],
  nodes: [], tokens: { catalog: { state: 'value', value: { sets, themes } } },
});
const set = (id: string, active: boolean, ...tokens: TokenDefinition[]) => ({ id, name: id, active, tokens });

describe('token compilation', () => {
  it('preserves alias dependencies and uses catalog order for precedence in every named theme', () => {
    const ir = fixture([
      set('foundation', true, token('semantic.accent', '{palette.accent}'), token('semantic.action', '{semantic.accent}')),
      set('light', true, token('palette.accent', '#123456')),
      set('dark', false, token('palette.accent', '#ABCDEF')),
    ], [{ id: 'light', name: 'Light', group: 'scheme', active: true, setIds: ['light', 'foundation'] },
      { id: 'dark', name: 'Dark', group: 'scheme', active: false, setIds: ['dark', 'light', 'foundation'] }]);
    const report = vi.fn();
    const plan = compileTokens(ir, report);
    const node = { id: 'node', tokenBindings: { state: 'value', value: [{ property: 'fill', name: 'semantic.action' }] } } as Node;
    const binding = plan.properties(node);
    expect(binding.get('fill', '#123456', 'color')).toBe(`var(${tokenIdentifier('semantic.action')})`);
    expect(binding.get('strokeColor', '#123456', 'color')).toBe('#123456');
    binding.finish();
    const files = plan.files();
    expect(files['src/design-system/tokens.css']).toContain(`${tokenIdentifier('semantic.action')}: var(${tokenIdentifier('semantic.accent')})`);
    expect(files['src/design-system/themes.css']).toContain('#abcdef');
    expect(plan.contexts.map(context => context.resolved.get('semantic.action')?.literal)).toEqual(['#123456', '#abcdef']);
    expect(report).not.toHaveBeenCalled();
  });

  it('diagnoses cycles, missing definitions, unsafe values, unsupported types and collisions', () => {
    const bad = token('dup', '#FFFFFF');
    const report = vi.fn();
    const plan = compileTokens(fixture([set('base', true, token('a', '{b}'), token('b', '{a}'),
      token('missing', '{no-such-token}'), token('invalid', 'red; x:url(https://example.invalid)'),
      token('structured', 'anything', 'typography'), bad, { ...bad, id: 'other' })]), report);
    expect(report.mock.calls.map(([, code]) => code).sort()).toEqual([
      'TOKEN_ALIAS_CYCLE', 'TOKEN_COLLISION', 'TOKEN_INVALID_VALUE', 'TOKEN_REFERENCE_MISSING', 'TOKEN_TYPE_UNSUPPORTED',
    ]);
    expect(plan.files()['src/design-system/tokens.css']).not.toContain('url(');
    expect(new Set(['a.b', 'a_db', 'a-b', 'a..d', 'A.b', 'a b'].map(tokenIdentifier)).size).toBe(6);
  });

  it('reports an authored binding that cannot resolve in an alternate theme', () => {
    const report = vi.fn();
    const plan = compileTokens(fixture([set('base', true, token('accent', '#123456'))], [
      { id: 'empty', name: 'Empty theme', group: 'scheme', active: false, setIds: [] },
    ]), report);
    const node = { id: 'node', tokenBindings: { state: 'value', value: [{ property: 'fill', name: 'accent' }] } } as Node;
    expect(plan.properties(node).get('fill', '#123456', 'color')).toBe('#123456');
    expect(report).toHaveBeenCalledWith('node', 'TOKEN_BINDING_UNRESOLVED', 'tokens.bindings.fill', expect.any(String), expect.any(String));
  });

  it('validates an outer-shadow definition and preserves an alias to it', () => {
    const shadow: TokenDefinition = { id: 'shadow', name: 'shadow.raised', type: 'shadow', value: [
      { inset: 'false', offsetX: '0', offsetY: '3', spread: '0', blur: '10px', color: '#101d3029' },
    ] };
    const report = vi.fn();
    const plan = compileTokens(fixture([set('base', true, shadow, token('surface.shadow', '{shadow.raised}', 'shadow'))]), report);
    expect(plan.contexts[0]?.resolved.get('surface.shadow')).toMatchObject({ reference: 'shadow.raised', literal: /0px 3px .* 0px #101d3029/ });
    expect(plan.files()['src/design-system/tokens.css']).toContain(`${tokenIdentifier('surface.shadow')}: var(${tokenIdentifier('shadow.raised')})`);
    expect(report).not.toHaveBeenCalled();
  });

  it('uses a fill token for uniformly colored rich runs without replacing mixed authored paints', () => {
    const decoded = parseIR(readFileSync(new URL('../../../fixtures/m2/evidence/selected-board.ir.json', import.meta.url), 'utf8'));
    if (!decoded.ok) throw Error(decoded.issue);
    const { ir } = decoded;
    ir.tokens.catalog = { state: 'value', value: { themes: [], sets: [set('base', true, token('copy.ink', '#123456'))] } };
    const node = ir.nodes.find(node => node.type === 'text')!;
    if (!('value' in node.text)) throw Error('Fixture text unavailable.');
    node.paint.fills = { state: 'absent' };
    node.tokenBindings = { state: 'value', value: [{ property: 'fill', name: 'copy.ink' }] };
    const run = { fontId: 'sourcesanspro', fontFamily: 'sourcesanspro', fontSize: 16, fontWeight: 400, fontStyle: 'normal',
      lineHeight: 1.2, letterSpacing: 0, color: '#123456', opacity: 1, decoration: 'none' } as const;
    const rich = { grow: 'auto-height', verticalAlign: 'top', paragraphs: [
      { start: 0, end: 4, align: 'left', runs: [{ ...run, start: 0, end: 4 }] },
      { start: 5, end: 8, align: 'left', runs: [{ ...run, start: 5, end: 8 }] },
    ] } as const;
    node.text.value.characters = 'Copy\nInk';
    node.text.value.rich = { ...rich, paragraphs: rich.paragraphs.map(paragraph => ({ ...paragraph, runs: paragraph.runs.map(run => ({ ...run })) })) };
    const styles = () => Object.entries(compile(ir, new Map()).files).filter(([path]) => path.startsWith('src/styles/')).map(([, file]) => file).join('\n');
    expect(styles()).toContain(`color: var(${tokenIdentifier('copy.ink')})`);
    node.text.value.rich.paragraphs[1]!.runs[0]!.color = '#e63b21';
    expect(styles()).not.toContain(`color: var(${tokenIdentifier('copy.ink')})`);
    expect(styles()).toContain('#e63b21');
  });
});
