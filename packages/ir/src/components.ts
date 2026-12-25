import { z } from 'zod';

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const label = z.string().min(1).max(256);
export const componentKey = (libraryId: string, definitionId: string) => `component:${libraryId}:${definitionId}`;
export const variantKey = (libraryId: string, setId: string) => `variant:${libraryId}:${setId}`;

export const componentRecordSchema = z.strictObject({
  id: z.string().max(160), libraryId: id, definitionId: id, mainShapeId: id, name: label,
  path: z.string().max(512),
  variant: z.strictObject({ setId: id, name: label,
    axes: z.array(z.strictObject({ name: label, value: z.string().max(256) })).min(1).max(16),
  }).refine(variant => new Set(variant.axes.map(axis => axis.name)).size === variant.axes.length).optional(),
}).refine(component => component.id === componentKey(component.libraryId, component.definitionId));

export const componentPartSchema = z.strictObject({
  head: z.boolean(), main: z.boolean(), referenceId: id.optional(),
  comparison: z.enum(['definition', 'derived', 'unavailable']),
  differences: z.array(z.enum(['text', 'paint', 'geometry', 'visibility', 'asset', 'tokens'])).max(6),
}).refine(part => (part.comparison === 'unavailable') === !part.referenceId &&
  (part.comparison === 'derived' || part.differences.length === 0) && new Set(part.differences).size === part.differences.length);

export type ComponentRecord = z.infer<typeof componentRecordSchema>;
