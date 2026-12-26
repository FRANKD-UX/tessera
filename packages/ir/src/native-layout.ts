import { z } from 'zod';

const length = z.number().min(0).max(100_000);
const signed = z.number().min(-100_000).max(100_000);
const sizing = z.enum(['fix', 'fill', 'auto']);
const alignment = z.enum(['start', 'center', 'end', 'stretch']);
const distribution = z.enum(['start', 'center', 'end', 'stretch', 'space-between', 'space-around', 'space-evenly']);
const common = {
  rowGap: length, columnGap: length, padding: z.tuple([length, length, length, length]),
  alignItems: alignment.optional(), alignContent: distribution.optional(), justifyContent: distribution.optional(), justifyItems: alignment.optional(),
  horizontalSizing: sizing, verticalSizing: sizing,
};
const track = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('auto') }),
  z.strictObject({ type: z.literal('fixed'), value: length }),
  z.strictObject({ type: z.literal('flex'), value: length.positive() }),
  z.strictObject({ type: z.literal('percent'), value: length.max(100) }),
]);
export const flowSchema = z.discriminatedUnion('kind', [
  z.strictObject({ ...common, kind: z.literal('flex'), direction: z.enum(['row', 'row-reverse', 'column', 'column-reverse']),
    wrap: z.enum(['wrap', 'nowrap']).optional() }),
  z.strictObject({ ...common, kind: z.literal('grid'), direction: z.enum(['row', 'column']),
    rows: z.array(track).min(1).max(256), columns: z.array(track).min(1).max(256) }),
]);
const cellIndex = z.number().int().min(1).max(256);
const selfAlignment = z.enum(['auto', ...alignment.options]);
const cell = z.strictObject({ row: cellIndex, column: cellIndex, rowSpan: cellIndex, columnSpan: cellIndex,
  mode: z.enum(['auto', 'manual', 'area']).optional(), areaName: z.string().max(256).optional(),
  align: selfAlignment.optional(), justify: selfAlignment.optional() });
export const flowItemSchema = z.strictObject({
  absolute: z.boolean(), horizontalSizing: sizing, verticalSizing: sizing, zIndex: signed.int(),
  align: selfAlignment.optional(), margin: z.tuple([signed, signed, signed, signed]),
  minWidth: length.optional(), maxWidth: length.optional(), minHeight: length.optional(), maxHeight: length.optional(), cell: cell.optional(),
});
export const constraintsSchema = z.strictObject({
  horizontal: z.enum(['left', 'right', 'leftright', 'center', 'scale']).optional(),
  vertical: z.enum(['top', 'bottom', 'topbottom', 'center', 'scale']).optional(),
});
export type FlowLayout = z.infer<typeof flowSchema>;
export type FlowItem = z.infer<typeof flowItemSchema>;
