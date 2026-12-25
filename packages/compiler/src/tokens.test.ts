import { describe, expect, it, vi } from 'vitest';
import type { DesignIR, Node, TokenCatalog, TokenDefinition } from '@tessera/ir';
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
});
