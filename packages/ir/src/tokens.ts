import { z } from 'zod';

export const tokenLimits = { sets: 64, themes: 32, perSet: 512, total: 2048, bindings: 64 } as const;
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const name = z.string().min(1).max(256);
const scalar = z.union([z.string().max(512), z.number(), z.boolean(), z.null()]);
const fields = z.record(name, z.union([scalar, z.array(scalar).max(32)])).refine(value => Object.keys(value).length <= 24);
export const tokenValueSchema = z.union([scalar, fields, z.array(z.union([scalar, fields])).max(32)]);
export const tokenDefinitionSchema = z.strictObject({ id, name, type: name, value: tokenValueSchema });
export const tokenSetSchema = z.strictObject({ id, name, active: z.boolean(), tokens: z.array(tokenDefinitionSchema).max(tokenLimits.perSet) });
export const tokenThemeSchema = z.strictObject({ id, externalId: z.string().max(256).optional(), name,
  group: z.string().max(256), active: z.boolean(), setIds: z.array(id).max(tokenLimits.sets) });
export const tokenCatalogSchema = z.strictObject({
  sourceLibraryId: id.optional(), sets: z.array(tokenSetSchema).max(tokenLimits.sets),
  themes: z.array(tokenThemeSchema).max(tokenLimits.themes),
}).superRefine((catalog, ctx) => {
  const sets = new Set(catalog.sets.map(set => set.id));
  if (sets.size !== catalog.sets.length || new Set(catalog.themes.map(theme => theme.id)).size !== catalog.themes.length ||
      catalog.themes.some(theme => new Set(theme.setIds).size !== theme.setIds.length || theme.setIds.some(id => !sets.has(id)))) {
    ctx.addIssue({ code: 'custom', message: 'Duplicate identity or invalid theme set reference.' });
  }
  let count = 0;
  for (const set of catalog.sets) {
    count += set.tokens.length;
    if (new Set(set.tokens.map(token => token.id)).size !== set.tokens.length) {
      ctx.addIssue({ code: 'custom', message: 'Duplicate token identity within a set.' });
    }
  }
  if (count > tokenLimits.total) ctx.addIssue({ code: 'custom', message: 'Token catalog exceeds the capture limit.' });
});
export const tokenBindingsSchema = z.array(z.strictObject({ property: name, name })).max(tokenLimits.bindings)
  .refine(bindings => new Set(bindings.map(binding => binding.property)).size === bindings.length);

export type TokenCatalog = z.infer<typeof tokenCatalogSchema>;
export type TokenDefinition = z.infer<typeof tokenDefinitionSchema>;
