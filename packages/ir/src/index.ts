import { z } from 'zod';
import { imageMimes, maxImageDimension, safeDimensions } from '@tessera/assets';
import { tokenBindingsSchema, tokenCatalogSchema } from './tokens';
import { componentPartSchema, componentRecordSchema } from './components';
import { constraintsSchema, flowItemSchema, flowSchema } from './native-layout';
import { responsiveSchema, validateResponsiveMapping } from './responsive';
import { navigationSchema, prototypeFlowSchema, routesSchema, validateRoutes } from './navigation';
import { overlayActionSchema, overlayConfigurationSchema, validateOverlayConfiguration } from './overlays';
export { overlayPosition, validateOverlayConfiguration } from './overlays';
export type { OverlayAction, OverlayConfiguration } from './overlays';
export { motionSchema, motionTime } from './motion';
export type { Motion } from './motion';
export { safeExternalUrl, validateRoutes } from './navigation';
export type { Navigation, PrototypeFlow, RouteConfiguration } from './navigation';
export { responsiveRoles, validateResponsiveMapping } from './responsive';
export type { ResponsiveMapping, ResponsiveRole } from './responsive';
export { constraintsSchema, flowItemSchema, flowSchema } from './native-layout';
export type { FlowItem, FlowLayout } from './native-layout';
export { componentKey, componentRecordSchema, variantKey } from './components';
export type { ComponentRecord } from './components';
export { tokenBindingsSchema, tokenCatalogSchema, tokenLimits, tokenValueSchema } from './tokens';
export type { TokenCatalog, TokenDefinition } from './tokens';

export const limits = {
  // Five explicit responsive route triplets and four overlay destination boards.
  boards: 19,
  nodes: 500,
  depth: 64,
  paints: 32,
  name: 512,
  text: 16_384,
  diagnostics: 8_192,
  assets: 16,
  assetBytes: 2 * 1024 * 1024,
  totalAssetBytes: 8 * 1024 * 1024,
  irChars: 4 * 1024 * 1024,
  nativeChars: 64 * 1024,
  totalNativeChars: 512 * 1024,
  actions: 2048,
  flows: 64,
} as const;

export const sourceId = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
export const scopedId = z.string().max(320).regex(/^[a-zA-Z0-9_:.-]+$/);
export const scopeSchema = z.strictObject({ fileId: sourceId, pageId: sourceId });
export type Scope = z.infer<typeof scopeSchema>;

export function nodeId(scope: Scope, shapeId: string): string {
  return `node:${scope.fileId}:${scope.pageId}:${shapeId}`;
}

export function boardId(scope: Scope, shapeId: string): string {
  return `board:${scope.fileId}:${scope.pageId}:${shapeId}`;
}

export function assetId(fileId: string, mediaId: string): string {
  return `asset:${fileId}:${mediaId}`;
}

export const observed = <T extends z.ZodType>(value: T) => z.union([
  z.strictObject({ state: z.enum(['value', 'explicit-default', 'source-default']), value }),
  z.strictObject({ state: z.literal('absent') }),
  z.strictObject({ state: z.enum(['unavailable', 'unsupported']), diagnosticId: scopedId }),
]);

const name = z.string().max(limits.name);
const textValue = z.string().max(limits.text);
const color = z.string().regex(/^#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?$/);
const unit = z.number().min(0).max(1);
const length = z.number().nonnegative();
const bounds = z.strictObject({ x: z.number(), y: z.number(), width: length, height: length });

export const diagnosticSchema = z.strictObject({
  id: scopedId,
  code: z.string().regex(/^[A-Z][A-Z0-9_]{0,47}$/),
  severity: z.enum(['info', 'warning', 'fatal']),
  sourceIds: z.array(scopedId).min(1).max(2),
  path: z.string().max(128),
  reason: name.min(1),
  resolution: name.min(1),
  fidelityLoss: z.boolean(),
});

const solidFill = z.strictObject({ kind: z.literal('solid'), color, opacity: observed(unit) });
const imageFill = z.strictObject({
  kind: z.literal('image'), asset: observed(scopedId), opacity: observed(unit),
  crop: observed(z.strictObject({ x: z.number(), y: z.number(), width: length, height: length })),
});
const effectLength = z.number().min(0).max(4096);
const effectOffset = z.number().min(-16384).max(16384);
const gradientCoordinate = z.number().min(-16).max(16);
export const gradientSchema = z.strictObject({
  kind: z.literal('gradient'), type: z.enum(['linear', 'radial']), opacity: observed(unit),
  startX: gradientCoordinate, startY: gradientCoordinate, endX: gradientCoordinate, endY: gradientCoordinate,
  width: gradientCoordinate.positive(),
  stops: z.array(z.strictObject({ color, opacity: unit, offset: unit })).min(2).max(32),
}).refine(gradient => (gradient.startX !== gradient.endX || gradient.startY !== gradient.endY) &&
  gradient.stops.every((stop, index) => index === 0 || stop.offset >= gradient.stops[index - 1]!.offset));
const fill = observed(z.discriminatedUnion('kind', [solidFill, imageFill, gradientSchema]));
export const strokeSchema = z.strictObject({
  color, opacity: unit, width: effectLength, alignment: z.enum(['inner', 'center']),
});
export const shadowSchema = z.strictObject({
  style: z.enum(['drop-shadow', 'inner-shadow']), color, opacity: unit,
  offsetX: effectOffset, offsetY: effectOffset, blur: effectLength, spread: effectLength,
});
export const blendSchema = z.enum(['multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn',
  'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity']);
// Public d uses absolute M/L/C/Z with comma-separated coordinates. Allow only this geometry, never markup or attributes.
const pathNumber = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?';
const pathPoint = `${pathNumber},${pathNumber}`;
const pathGrammar = new RegExp(`^(?:M${pathPoint}(?:(?:L${pathPoint})|(?:C${pathPoint},${pathPoint},${pathPoint}))*Z?)+$`);
export const pathDataSchema = z.string().max(16_384).refine(data => pathGrammar.test(data) &&
  data.match(new RegExp(pathNumber, 'g'))!.every(value => Math.abs(Number(value)) <= 1_000_000));
const layout = z.strictObject({
  kind: z.literal('flex'),
  direction: z.enum(['row', 'row-reverse', 'column', 'column-reverse']),
  rowGap: z.number(), columnGap: z.number(),
  padding: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  alignItems: observed(name), justifyContent: observed(name),
});
const typography = z.strictObject({
  fontId: sourceId,
  fontSize: z.number().positive().max(512),
  fontWeight: z.number().int().min(1).max(1000),
  fontStyle: z.enum(['normal', 'italic']),
  lineHeight: z.number().positive().max(20),
  letterSpacing: z.number().min(-512).max(512),
  align: z.enum(['left', 'center', 'right']),
});
const richRun = z.strictObject({
  start: z.number().int().nonnegative(), end: z.number().int().positive(),
  fontId: sourceId, fontFamily: name, fontSize: typography.shape.fontSize, fontWeight: typography.shape.fontWeight,
  fontStyle: typography.shape.fontStyle, lineHeight: typography.shape.lineHeight, letterSpacing: typography.shape.letterSpacing,
  color, opacity: unit, decoration: z.enum(['none', 'underline', 'line-through']),
});
const richText = z.strictObject({
  grow: z.enum(['fixed', 'auto-width', 'auto-height']), verticalAlign: z.enum(['top', 'center', 'bottom']),
  paragraphs: z.array(z.strictObject({
    start: z.number().int().nonnegative(), end: z.number().int().nonnegative(),
    align: z.enum(['left', 'center', 'right', 'justify']), runs: z.array(richRun).max(512),
  })).min(1).max(128),
  lineBaselines: z.array(z.number()).min(1).max(128).optional(),
});

const node = z.strictObject({
  id: scopedId, sourceId, name: observed(name),
  type: z.enum(['board', 'group', 'boolean', 'rectangle', 'path', 'text', 'ellipse', 'svg-raw', 'image', 'unknown']),
  parent: scopedId.nullable(),
  sourceIndex: z.number().int().nonnegative(),
  children: z.array(scopedId).max(limits.nodes),
  geometry: z.strictObject({
    pageBounds: bounds,
    parentPosition: observed(z.strictObject({ x: z.number(), y: z.number() })),
    rotation: observed(z.number()), flipX: observed(z.boolean()), flipY: observed(z.boolean()),
    matrix: observed(z.tuple([z.number(), z.number(), z.number(), z.number(), z.number(), z.number()])),
    localSize: z.strictObject({ width: length, height: length }).optional(),
    pathData: observed(pathDataSchema).optional(),
  }),
  visible: observed(z.boolean()),
  layout: observed(layout),
  flow: flowSchema.optional(), flowItem: flowItemSchema.optional(), constraints: constraintsSchema.optional(),
  paint: z.strictObject({
    opacity: observed(unit), fills: observed(z.array(fill).max(limits.paints)),
    cornerRadii: observed(z.tuple([length, length, length, length])),
    clipContent: observed(z.boolean()),
    strokes: z.array(observed(strokeSchema)).max(limits.paints).optional(),
    shadows: z.array(observed(shadowSchema)).max(limits.paints).optional(),
    blur: observed(effectLength).optional(),
    backgroundBlur: observed(effectLength).optional(),
    blend: observed(blendSchema).optional(),
    mask: observed(z.literal(true)).optional(),
  }),
  text: observed(z.strictObject({
    characters: textValue, fontFamily: observed(name), typography: observed(typography).optional(),
    layoutBounds: bounds.optional(), rich: richText.optional(),
  })),
  component: observed(scopedId),
  componentPart: componentPartSchema.optional(),
  tokenBindings: observed(tokenBindingsSchema).optional(),
});

const asset = z.strictObject({
  id: scopedId, sourceId, kind: z.literal('image'), mime: z.enum(imageMimes),
  displayName: name.optional(),
  size: z.number().int().min(24).max(limits.assetBytes),
  width: z.number().int().positive().max(maxImageDimension), height: z.number().int().positive().max(maxImageDimension),
  digest: z.string().regex(/^[a-f0-9]{64}$/), rights: z.literal('unconfirmed'),
}).refine(asset => safeDimensions(asset.width, asset.height));

export const irSchema = z.strictObject({
  schemaVersion: z.literal(1), sourceVersion: name.min(1), source: scopeSchema,
  sourceRenderer: z.enum(['wasm', 'classic', 'unknown']).optional(),
  boards: z.array(z.strictObject({
    id: scopedId, root: scopedId, pageId: sourceId, width: length.positive(), height: length.positive(),
  })).min(1).max(limits.boards),
  responsive: responsiveSchema.optional(),
  routes: routesSchema.optional(),
  overlays: overlayConfigurationSchema.optional(),
  overlayActions: z.array(overlayActionSchema).max(limits.actions).optional(),
  flows: z.array(prototypeFlowSchema).max(limits.flows).optional(),
  nodes: z.array(node).min(1).max(limits.nodes),
  components: z.array(componentRecordSchema).max(limits.nodes),
  tokens: z.strictObject({ catalog: observed(z.union([z.tuple([]), tokenCatalogSchema])) }),
  assets: z.array(asset).max(limits.assets),
  interactions: z.array(navigationSchema).max(limits.actions),
  diagnostics: z.array(diagnosticSchema).max(limits.diagnostics),
});

export type DesignIR = z.infer<typeof irSchema>;
export type Node = z.infer<typeof node>;
export type Fill = z.infer<typeof fill>;
export type Asset = z.infer<typeof asset>;
export type Diagnostic = z.infer<typeof diagnosticSchema>;
export type RichText = z.infer<typeof richText>;
export type RichRun = z.infer<typeof richRun>;

export type IRResult = { ok: true; ir: DesignIR } | { ok: false; issue: string };

function hasUnlinkedObservation(root: unknown, diagnostics: Map<string, Diagnostic>, sources: string[]) {
  const pending = [root];
  while (pending.length > 0) {
    const next = pending.pop();
    if (typeof next !== 'object' || next === null) continue;
    if ('state' in next && (next.state === 'unavailable' || next.state === 'unsupported') &&
        'diagnosticId' in next && typeof next.diagnosticId === 'string') {
      const diagnostic = diagnostics.get(next.diagnosticId);
      if (!diagnostic?.sourceIds.some(id => sources.includes(id))) return true;
    }
    pending.push(...Object.values(next));
  }
  return false;
}

function richTextIsPartitioned(text: string, rich: RichText): boolean {
  const paragraphs = text.split('\n');
  if (paragraphs.length !== rich.paragraphs.length || /[\r\t]/.test(text)) return false;
  let offset = 0;
  for (const [index, paragraph] of rich.paragraphs.entries()) {
    const length = paragraphs[index]!.length;
    if (paragraph.start !== offset || paragraph.end !== offset + length) return false;
    let end = offset;
    for (const run of paragraph.runs) {
      if (run.start !== end || run.end <= end || run.end > paragraph.end ||
          (/[\uD800-\uDBFF]/.test(text.charAt(run.end - 1)) && /[\uDC00-\uDFFF]/.test(text.charAt(run.end)))) return false;
      end = run.end;
    }
    if (end !== paragraph.end) return false;
    offset = paragraph.end + 1;
  }
  return rich.lineBaselines?.every((value, index, baselines) => index === 0 || value > baselines[index - 1]!) ?? true;
}

function graphIssue(ir: DesignIR): string | undefined {
  const scope = ir.source;
  const nodes = new Map(ir.nodes.map(node => [node.id, node]));
  const assets = new Map(ir.assets.map(asset => [asset.id, asset]));
  const diagnostics = new Map(ir.diagnostics.map(diagnostic => [diagnostic.id, diagnostic]));
  const components = new Map(ir.components.map(component => [component.id, component]));
  if (nodes.size !== ir.nodes.length || assets.size !== ir.assets.length || diagnostics.size !== ir.diagnostics.length || components.size !== ir.components.length) {
    return 'Duplicate node, asset, component or diagnostic ID.';
  }
  if (ir.assets.some(asset => asset.id !== assetId(scope.fileId, asset.sourceId)) ||
      ir.assets.reduce((size, asset) => size + asset.size, 0) > limits.totalAssetBytes) {
    return 'Invalid asset identity or total size.';
  }
  const roots = new Set<string>();
  const pending: { id: string; depth: number; componentId?: string }[] = [];
  for (const board of ir.boards) {
    const root = nodes.get(board.root);
    if (root?.type !== 'board' || root.parent !== null || board.id !== boardId(scope, root.sourceId) ||
        board.pageId !== scope.pageId || roots.has(board.root)) return 'Invalid or duplicate board root.';
    roots.add(board.root);
    pending.push({ id: board.root, depth: 0 });
  }
  const visited = new Set<string>();
  const usedAssets = new Set<string>();
  const scopedSources = new Set([...nodes.keys(), ...assets.keys(), ...ir.boards.map(board => board.id)]);
  if (ir.diagnostics.some(diagnostic => diagnostic.sourceIds.some(id => !scopedSources.has(id)))) {
    return 'Diagnostic source does not exist.';
  }
  while (pending.length > 0) {
    const next = pending.pop()!;
    const node = nodes.get(next.id);
    if (!node || visited.has(node.id) || next.depth > limits.depth) return 'Invalid, cyclic or excessively deep node tree.';
    if (node.id !== nodeId(scope, node.sourceId)) return 'Invalid node identity.';
    visited.add(node.id);
    const indices = new Set<number>();
    for (const childId of node.children) {
      const child = nodes.get(childId);
      if (child?.parent !== node.id || indices.has(child.sourceIndex)) return 'Child/parent references or sibling indices disagree.';
      indices.add(child.sourceIndex);
      pending.push({ id: childId, depth: next.depth + 1, componentId: 'value' in node.component ? node.component.value : undefined });
    }
    if (hasUnlinkedObservation(node, diagnostics, [node.id])) return 'Node observation lacks a matching diagnostic.';
    if ('value' in node.text && node.text.value.rich &&
        (node.type !== 'text' || !richTextIsPartitioned(node.text.value.characters, node.text.value.rich))) return 'Invalid rich text ranges.';
    if ('value' in node.component) {
      const definition = components.get(node.component.value);
      const part = node.componentPart;
      if (!definition || !part || (!part.head && next.componentId !== definition.id) ||
          (part.head && part.referenceId && part.referenceId !== definition.mainShapeId)) return 'Invalid component or counterpart reference.';
    } else if (node.componentPart) return 'Component counterpart lacks a component record.';
    if ('value' in node.paint.fills) {
      for (const slot of node.paint.fills.value) {
        if ('value' in slot && slot.value.kind === 'image' && 'value' in slot.value.asset) {
          const id = slot.value.asset.value;
          if (!assets.has(id)) return 'Image references a missing asset.';
          usedAssets.add(id);
        }
      }
    }
  }
  if (visited.size !== nodes.size) return 'Unreachable nodes are not allowed.';
  if (ir.overlays) {
    const configured = validateOverlayConfiguration(ir.overlays, ir.boards);
    if (!configured.ok) return configured.issue;
  }
  const pageSources = { boards: ir.boards.filter(board => !ir.overlays?.targets.some(target => target.boardId === board.id)), nodes: ir.nodes };
  if (ir.responsive) {
    if (ir.routes) return 'Do not combine a single responsive composition with routed pages.';
    const mapped = validateResponsiveMapping(ir.responsive, pageSources);
    if (!mapped.ok) return mapped.issue;
  }
  if (ir.routes) {
    const mapped = validateRoutes(ir.routes, pageSources);
    if (!mapped.ok) return mapped.issue;
  }
  if (ir.interactions.some(item => !nodes.has(item.sourceId))) return 'Navigation source does not exist.';
  if (ir.overlayActions?.some(item => !nodes.has(item.sourceId))) return 'Overlay interaction source does not exist.';
  if (usedAssets.size !== assets.size) return 'Unreferenced assets are not allowed.';
  if (hasUnlinkedObservation(ir.tokens, diagnostics, ir.boards.map(board => board.id))) return 'Token observation lacks a matching diagnostic.';
  return undefined;
}

/** Parse the size-bounded, untrusted IR wire representation, then check graph invariants. */
export function parseIR(json: string): IRResult {
  if (json.length > limits.irChars) return { ok: false, issue: 'IR exceeds its size limit.' };
  let input: unknown;
  try { input = JSON.parse(json); }
  catch { return { ok: false, issue: 'IR is not valid JSON.' }; }
  if (input && typeof input === 'object') {
    const fields = input as Record<string, unknown>;
    const maximum = { boards: limits.boards, nodes: limits.nodes, components: limits.nodes, assets: limits.assets,
      interactions: limits.actions, overlayActions: limits.actions, flows: limits.flows, diagnostics: limits.diagnostics };
    for (const [field, count] of Object.entries(maximum)) {
      const entries = fields[field];
      if (Array.isArray(entries) && entries.length > count) return { ok: false, issue: `IR ${field} exceeds its count limit.` };
    }
  }
  const result = irSchema.safeParse(input);
  if (!result.success) {
    const path = result.error.issues[0]?.path.join('.') || 'envelope';
    return { ok: false, issue: `Invalid IR field: ${path}.` };
  }
  const issue = graphIssue(result.data);
  return issue ? { ok: false, issue } : { ok: true, ir: result.data };
}
