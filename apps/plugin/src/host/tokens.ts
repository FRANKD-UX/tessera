import type { Penpot, Shape } from '@penpot/plugin-types';
import { tokenBindingsSchema, tokenCatalogSchema, tokenLimits } from '@tessera/ir';
import type { DesignIR, Node } from '@tessera/ir';

type Finding = (code: string, path: string, reason: string, resolution: string) => string;

export function readCatalog(host: Penpot, report: Finding): DesignIR['tokens'] {
  const unavailable = (reason: string): DesignIR['tokens'] => ({ catalog: {
    state: 'unavailable', diagnosticId: report('TOKEN_CATALOG', 'tokens.catalog', reason, 'Check library read access and the source catalog.'),
  } });
  try {
    const catalog = host.library?.local?.tokens;
    if (!catalog || !Array.isArray(catalog.sets) || !Array.isArray(catalog.themes)) return unavailable('The public token catalog was not returned.');
    const { sets, themes } = catalog;
    if (sets.length > tokenLimits.sets || themes.length > tokenLimits.themes) return unavailable('The token catalog exceeds the supported collection limit.');
    let count = 0;
    const snapshots = sets.map(set => {
      const tokens = set.tokens;
      count += tokens.length;
      if (tokens.length > tokenLimits.perSet || count > tokenLimits.total) throw new Error('Token count exceeds the capture limit.');
      return { id: set.id, name: set.name, active: set.active,
        tokens: tokens.map(token => ({ id: token.id, name: token.name, type: token.type, value: token.value })) };
    });
    const parsed = tokenCatalogSchema.safeParse({ sourceLibraryId: host.library.tokensSource?.id,
      sets: snapshots, themes: themes.map(theme => ({ id: theme.id, externalId: theme.externalId ?? undefined,
        group: theme.group, name: theme.name, active: theme.active, setIds: theme.activeSets.map(set => set.id) })) });
    if (!parsed.success) return unavailable('The public token catalog returned incomplete, invalid or out-of-range metadata.');
    return { catalog: { state: 'value', value: parsed.data } };
  } catch {
    return unavailable('Penpot did not return a readable token catalog within capture limits.');
  }
}

export function readBindings(shape: Shape, report: Finding): Node['tokenBindings'] {
  try {
    const entries = Object.entries(shape.tokens ?? {});
    if (!entries.length) return undefined;
    const parsed = tokenBindingsSchema.safeParse(entries.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([property, name]) => ({ property, name })));
    if (parsed.success) return { state: 'value', value: parsed.data };
  } catch { /* Unavailable property metadata is reported below. */ }
  return { state: 'unavailable', diagnosticId: report('TOKEN_BINDINGS', 'tokens.bindings', 'Penpot did not return usable authored token names for this layer.', 'Review the layer token bindings in Penpot.') };
}
