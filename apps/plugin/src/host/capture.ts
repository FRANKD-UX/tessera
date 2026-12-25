import type { Board, Fill as PenpotFill, ImageData, Penpot, Shape, Text } from '@penpot/plugin-types';
import { assetId, boardId, gradientSchema, limits, nodeId, parseIR, pathDataSchema, sourceId } from '@tessera/ir';
import type { Asset, DesignIR, Diagnostic, Fill, Node } from '@tessera/ir';
import { digest, imageMimes, inspectImage, safeDimensions } from '@tessera/assets';
import { payloadSchema } from '../protocol';
import type { CaptureRequest, JobError, Payload, Response } from '../protocol';
import type { ReadSelection } from './selection';
import type { CaptureJob } from './job';
import { readRichText, readSvgBaselines, textNumber } from './rich-text';
import { readEffects } from './effects';

type Selection = Extract<ReadSelection, { boards: Board[] }>;
type Progress = (phase: Extract<Response, { kind: 'progress' }>['phase'], count: number) => void;
type Report = (id: string, code: string, path: string, reason: string, resolution: string, loss?: boolean) => string;

const absent = () => ({ state: 'absent' as const });
const value = <T>(value: T) => ({ state: 'value' as const, value });
const sourceDefault = <T>(value: T) => ({ state: 'source-default' as const, value });
const unsupported = (diagnosticId: string) => ({ state: 'unsupported' as const, diagnosticId });
const unavailable = (diagnosticId: string) => ({ state: 'unavailable' as const, diagnosticId });
const optional = <T>(input: T | undefined | null) => input == null ? absent() : value(input);
const pause = () => new Promise<void>(resolve => setTimeout(resolve, 0));
const compareIds = (a: { id: string }, b: { id: string }) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

export class CaptureError extends Error {
  constructor(readonly code: JobError) { super(code); }
}

type Use = { node: string; path: string; fill: Extract<Extract<Fill, { value: unknown }>['value'], { kind: 'image' }> };
type Images = Map<string, { source: ImageData; uses: Use[] }>;

function readFill(fill: PenpotFill, index: number, id: string, media: Images, report: Report): Fill {
  const path = `paint.fills.${index}`;
  const opacity = fill.fillOpacity == null ? sourceDefault(1) : value(fill.fillOpacity);
  if (fill.fillColorRefId || fill.fillColorRefFile) {
    report(id, 'COLOR_LINK', `${path}.link`, 'Linked paint identity is not captured.', 'Review the captured literal before exporting.');
  }
  if (fill.fillImage && !fill.fillColorGradient) {
    const image: Use['fill'] = {
      kind: 'image', opacity, asset: absent(),
      crop: unavailable(report(id, 'IMAGE_CROP', `${path}.crop`, 'The Plugin API does not expose general authored crop metadata.', 'Review placement against the source board.')),
    };
    const imageId = fill.fillImage.id;
    const entry = media.get(imageId) ?? { source: fill.fillImage, uses: [] };
    entry.uses.push({ node: id, path: `${path}.asset`, fill: image });
    media.set(imageId, entry);
    return value(image);
  }
  if (fill.fillColor && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(fill.fillColor) && !fill.fillColorGradient) {
    return value({ kind: 'solid', color: fill.fillColor, opacity });
  }
  const gradient = fill.fillColorGradient;
  if (gradient && !fill.fillImage && Array.isArray(gradient.stops) && gradient.stops.length <= 32) {
    const parsed = gradientSchema.safeParse({ kind: 'gradient', type: gradient.type, opacity,
      startX: gradient.startX, startY: gradient.startY, endX: gradient.endX, endY: gradient.endY, width: gradient.width,
      stops: gradient.stops.map(stop => ({ color: stop.color, opacity: stop.opacity, offset: stop.offset })),
    });
    if (parsed.success) return value(parsed.data);
  }
  return unsupported(report(id, 'FILL_UNSUPPORTED', path, 'This paint slot uses an unsupported gradient or fill value.', 'Review the authored paint in Penpot.'));
}

function readText(shape: Text, id: string, report: Report): Node['text'] {
  const characters = shape.characters;
  if (characters.length > limits.text) throw new CaptureError('limit');
  const fontFamily = shape.fontFamily === 'mixed' ? absent() : optional(shape.fontFamily);
  const fontSize = textNumber(shape.fontSize ?? '', true);
  const fontWeight = textNumber(shape.fontWeight ?? '', false);
  const lineHeight = textNumber(shape.lineHeight ?? '', false);
  const letterSpacing = textNumber(shape.letterSpacing ?? '', true);
  const { fontId, fontStyle, align } = shape;
  const singleLine = !/[\r\n\t]/.test(characters) && characters.length <= 96;
  const plainText = [null, undefined, 'none'].includes(shape.textDecoration) &&
    [null, undefined, 'none'].includes(shape.textTransform) && [null, undefined, 'ltr'].includes(shape.direction) &&
    [null, undefined, 'top'].includes(shape.verticalAlign);
  const measured = shape.textBounds;
  const layoutBounds = measured && [measured.x, measured.y, measured.width, measured.height].every(Number.isFinite) &&
    measured.width >= 0 && measured.height >= 0
    ? { x: measured.x, y: measured.y, width: measured.width, height: measured.height } : undefined;
  if (singleLine && plainText && fontId === 'sourcesanspro' && shape.fontFamily === 'sourcesanspro' &&
      fontStyle === 'normal' && fontWeight === 400 && (align === 'left' || align === 'center' || align === 'right') &&
      fontSize > 0 && fontSize <= 512 && lineHeight > 0 && lineHeight <= 20 && Math.abs(letterSpacing) <= 512 &&
      (shape.growType == null || shape.growType === 'fixed')) {
    return value({ characters, fontFamily, typography: value({ fontId, fontSize, fontWeight, fontStyle, lineHeight, letterSpacing, align }), layoutBounds });
  }
  try {
    const rich = readRichText(shape, characters);
    if (rich) return value({ characters, fontFamily, layoutBounds, rich });
  } catch { /* Some aggregate range getters can fail on mixed properties, so retain editable fallback text. */ }
  return value({ characters, fontFamily, typography: unsupported(report(
    id, 'TEXT_PARTIAL', 'text.typography', 'The public text ranges could not capture all styles, alignment, or text within the supported limits.',
    'Review the original typography or accept the editable plain-text fallback.',
  )) });
}

function readNode(shape: Shape, id: string, parent: string | null, children: string[], media: Images, report: Report): Node {
  const allowed = ['board', 'group', 'boolean', 'rectangle', 'path', 'text', 'ellipse', 'svg-raw', 'image'];
  const type = allowed.includes(shape.type) ? shape.type : 'unknown';
  if (type === 'unknown' || type === 'svg-raw') {
    report(id, 'SHAPE_DETAILS', 'type', 'Only the shape hierarchy and basic styling are captured for this shape.', 'Qualify its geometry or vector asset in a later milestone.');
  }
  const bounds = shape.bounds;
  const text = shape.type === 'text' ? readText(shape, id, report) : absent();
  const fills = 'value' in text && text.value.rich ? undefined : shape.fills;
  if (Array.isArray(fills) && fills.length > limits.paints) throw new CaptureError('limit');
  if ((shape.strokes?.length ?? 0) > limits.paints || (shape.shadows?.length ?? 0) > limits.paints) throw new CaptureError('limit');
  const effects = readEffects(shape, (code, path, reason) => report(id, code, path, reason, 'Review the original effect in Penpot.'));
  const localSize = [shape.width, shape.height].every(size => Number.isFinite(size) && size > 0)
    ? { width: shape.width, height: shape.height } : undefined;
  const vector = shape.type === 'path' || shape.type === 'boolean' ? pathDataSchema.safeParse(shape.d) : undefined;
  const pathData = vector?.success ? value(vector.data) : vector ? unsupported(report(id, 'VECTOR_GEOMETRY', 'geometry.pathData',
    'The vector is outside the supported absolute move, line, cubic and close commands.', 'Review the original vector in Penpot.')) : undefined;
  if (shape.fixedWhenScrolling) report(id, 'SCROLL_FIXED', 'layout.fixed', 'Fixed scrolling behavior is not captured.', 'Review this node with the prototype behavior fixtures.');
  if (shape.interactions?.length) report(id, 'INTERACTIONS', 'interactions', 'Authored prototype interactions are present but not captured in M1.', 'Qualify the behavior separately before compiling it.');
  if (shape.tokens && Object.keys(shape.tokens).length) report(id, 'TOKEN_BINDINGS', 'tokens.bindings', 'Only effective paint values are captured; authored token bindings are not.', 'Qualify theme and property bindings before token emission.');

  let layout: Node['layout'] = absent();
  if (shape.type === 'board' && shape.flex) {
    const flex = shape.flex;
    layout = value({
      kind: 'flex', direction: flex.dir, rowGap: flex.rowGap, columnGap: flex.columnGap,
      padding: [flex.topPadding, flex.rightPadding, flex.bottomPadding, flex.leftPadding],
      alignItems: optional(flex.alignItems), justifyContent: optional(flex.justifyContent),
    });
    report(id, 'FLEX_PARTIAL', 'layout', 'Direction, gaps, padding and alignment are captured; other flex and sizing rules are not.', 'Verify the remaining authored flex fields before layout emission.');
  } else if (shape.type === 'board' && shape.grid) {
    layout = unsupported(report(id, 'GRID', 'layout', 'Grid tracks and placement are not captured in M1.', 'Qualify authored grid properties before layout emission.'));
  }
  if (shape.layoutChild || shape.layoutCell || shape.constraintsHorizontal || shape.constraintsVertical) {
    report(id, 'LAYOUT_CONSTRAINTS', 'layout.constraints', 'Child sizing, constraints and placement are not captured.', 'Compare authored constraints before interpreting measured geometry as responsive layout.');
  }

  const radii: [number, number, number, number] = [
    shape.borderRadiusTopLeft, shape.borderRadiusTopRight, shape.borderRadiusBottomRight, shape.borderRadiusBottomLeft,
  ];
  const matrix = unavailable(report(id, 'AFFINE_MATRIX', 'geometry.matrix', 'The public API exposes rotation and flips but no raw affine matrix.', 'Use qualified native evidence for complex transforms.', false));
  return {
    id, sourceId: shape.id, type, parent, children, sourceIndex: shape.parentIndex,
    name: shape.name.length <= limits.name ? value(shape.name) : unsupported(report(id, 'NAME_LIMIT', 'name', 'The shape name exceeds the capture limit.', 'Shorten the source label and retry.', false)),
    geometry: {
      pageBounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height },
      parentPosition: parent ? value({ x: shape.parentX, y: shape.parentY }) : absent(),
      rotation: optional(shape.rotation), flipX: optional(shape.flipX), flipY: optional(shape.flipY), matrix,
      localSize, pathData,
    },
    visible: optional(shape.visible), layout,
    paint: {
      opacity: optional(shape.opacity),
      fills: Array.isArray(fills) ? value(fills.map((fill, index) => readFill(fill, index, id, media, report))) : fills === 'mixed'
        ? unsupported(report(id, 'MIXED_FILLS', 'paint.fills', 'Mixed fills need styled range extraction.', 'Qualify the original styles before emission.'))
        : absent(),
      cornerRadii: radii.every(Number.isFinite) ? value(radii) : absent(),
      clipContent: shape.type === 'board' ? optional(shape.clipContent) : absent(),
      ...effects,
    },
    text,
    component: shape.isComponentInstance() ? unsupported(report(id, 'COMPONENT', 'component', 'A component relationship exists but its definition and override provenance are not captured.', 'Qualify component identity, variants and overrides before code generation.')) : absent(),
  };
}

async function waitFor<T>(operation: Promise<T>, job: CaptureJob): Promise<T> {
  let detach: () => void = () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const interruption = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Penpot read timed out.')), 10_000);
    detach = job.onCancel(reject);
  });
  try { return await Promise.race([operation, interruption]); }
  finally {
    clearTimeout(timer);
    detach();
  }
}

async function resolveAssets(media: Images, request: CaptureRequest, job: CaptureJob, report: Report, progress: Progress) {
  const assets: Asset[] = [];
  const bytes: Payload['bytes'] = [];
  let sum = 0;
  for (const [mediaId, entry] of media) {
    job.throwIfCancelled();
    const id = assetId(request.scope.fileId, mediaId);
    let code = 'IMAGE_UNSUPPORTED';
    let reason = 'Only bounded Penpot-hosted PNG and JPEG image fills are supported.';
    if (!request.options.images) {
      code = 'IMAGE_NOT_REQUESTED';
      reason = 'Local image bytes were not requested for this capture.';
    } else if (assets.length >= limits.assets) {
      code = 'IMAGE_LIMIT';
      reason = 'The number of readable images exceeds the capture limit.';
    } else if (sourceId.safeParse(mediaId).success && imageMimes.some(mime => mime === entry.source.mtype) &&
               safeDimensions(entry.source.width, entry.source.height)) {
      try {
        const data = await waitFor(entry.source.data(), job);
        const info = data instanceof Uint8Array && data.byteLength <= limits.assetBytes &&
          sum + data.byteLength <= limits.totalAssetBytes && inspectImage(data);
        if (!info || info.mime !== entry.source.mtype || info.width !== entry.source.width || info.height !== entry.source.height) {
          code = 'IMAGE_INVALID';
          reason = 'The image failed format, metadata, integrity, or capture-limit validation.';
        } else {
          const hash = digest(data);
          job.throwIfCancelled();
          assets.push({ id, sourceId: mediaId, kind: 'image', mime: info.mime, size: data.byteLength,
            width: info.width, height: info.height, digest: hash, rights: 'unconfirmed',
            displayName: entry.source.name?.slice(0, limits.name) });
          bytes.push({ id, data: Uint8Array.from(data) });
          sum += data.byteLength;
          for (const use of entry.uses) use.fill.asset = value(id);
          progress('assets', assets.length);
          continue;
        }
      } catch {
        job.throwIfCancelled();
        code = 'IMAGE_READ_FAILED';
        reason = 'Penpot did not return readable image bytes.';
      }
    }
    for (const use of entry.uses) {
      use.fill.asset = unavailable(report(use.node, code, use.path, reason, 'Use a bounded Penpot-hosted PNG or JPEG without unqualified metadata, enable image capture, or review the missing asset.'));
    }
  }
  return { assets: assets.sort(compareIds), bytes: bytes.sort(compareIds) };
}

async function nativeEvidence(host: Penpot, selection: Selection, request: CaptureRequest, fontSafeBoards: Set<string>, renderer: NonNullable<DesignIR['sourceRenderer']>, job: CaptureJob, report: Report, progress: Progress) {
  const native: Payload['native'] = [];
  let remaining = limits.totalNativeChars as number;
  for (const board of [...selection.boards].sort(compareIds)) {
    job.throwIfCancelled();
    const id = boardId(request.scope, board.id);
    async function read(kind: string, generate: () => string | Promise<string>) {
      try {
        job.throwIfCancelled();
        const content = await waitFor(Promise.resolve(generate()), job);
        if (content.length <= limits.nativeChars && content.length <= remaining) {
          remaining -= content.length;
          return content;
        }
      } catch { job.throwIfCancelled(); }
      report(id, 'NATIVE_UNAVAILABLE', `native.${kind}`, 'The native sample failed or exceeded its size budget.', 'Use the structured capture and qualify the native sample separately.', false);
      return null;
    }
    native.push({
      boardId: id, sourceVersion: host.version, renderer,
      html: await read('html', () => host.generateMarkup([board], { type: 'html' })),
      css: await read('css', () => host.generateStyle([board], { type: 'css', withPrelude: false, includeChildren: true })),
      svg: await read('svg', () => host.generateMarkup([board], { type: 'svg' })),
      fonts: fontSafeBoards.has(board.id) ? await read('fonts', () => host.generateFontFaces([board])) : null,
    });
    if (!fontSafeBoards.has(board.id)) report(id, 'NATIVE_FONT_UNAVAILABLE', 'native.fonts', 'Native font CSS may request a provider for this board.', 'Qualify the fonts separately; M1 requests only the verified bundled family.', false);
    progress('native', native.length);
    await pause();
  }
  return native;
}

export async function capture(host: Penpot, selection: Selection, request: CaptureRequest, job: CaptureJob, progress: Progress, watch: (id: string) => void): Promise<Payload> {
  const scope = request.scope;
  const revision = selection.file.revn;
  const features = selection.file.features;
  const sourceRenderer = features == null ? 'unknown' : features.includes('render-wasm/v1') ? 'wasm' : 'classic';
  const diagnostics: Diagnostic[] = [];
  const report: Report = (id, code, path, reason, resolution, loss = true) => {
    if (diagnostics.length >= limits.diagnostics) throw new CaptureError('limit');
    const diagnosticId = `${id}:${code}:${path}`;
    diagnostics.push({ id: diagnosticId, code, sourceIds: [id], severity: loss ? 'warning' : 'info', path, reason, resolution, fidelityLoss: loss });
    return diagnosticId;
  };
  const media: Images = new Map();
  const nodes: Node[] = [];
  const richShapes: { shape: Text; node: Node }[] = [];
  const visited = new Set<string>();
  const fontSafe = new Set<string>();
  const boardRoots = [...selection.boards].sort(compareIds);
  const boards = boardRoots.map(board => ({ id: boardId(scope, board.id), root: nodeId(scope, board.id), pageId: scope.pageId, width: board.width, height: board.height }));
  const tokens = { catalog: unsupported(report(boards[0]!.id, 'TOKEN_CATALOG', 'tokens.catalog', 'M1 does not read the file or library token catalog.', 'Qualify theme precedence and bindings before emitting CSS custom properties.')) };
  progress('nodes', 0);
  for (const board of boardRoots) {
    let onlyBundledFonts = true;
    const pending: { shape: Shape; parent: string | null; depth: number }[] = [{ shape: board, parent: null, depth: 0 }];
    while (pending.length > 0) {
      job.throwIfCancelled();
      const { shape, parent, depth } = pending.pop()!;
      const id = nodeId(scope, shape.id);
      if (visited.has(id) || !sourceId.safeParse(shape.id).success) throw new CaptureError('invalid-selection');
      if (depth > limits.depth || visited.size >= limits.nodes) throw new CaptureError('limit');
      visited.add(id);
      watch(shape.id);
      const children = 'children' in shape && Array.isArray(shape.children) ? shape.children : [];
      if (children.length > limits.nodes - visited.size - pending.length) throw new CaptureError('limit');
      if (shape.type === 'text' && (shape.fontId !== 'sourcesanspro' || shape.fontFamily !== 'sourcesanspro')) {
        onlyBundledFonts = false;
      }
      const node = readNode(shape, id, parent, children.map(child => nodeId(scope, child.id)), media, report);
      nodes.push(node);
      if (shape.type === 'text' && 'value' in node.text && node.text.value.rich) richShapes.push({ shape, node });
      for (const child of [...children].reverse()) {
        if (child.parent?.id !== shape.id) throw new CaptureError('stale-selection');
        pending.push({ shape: child, parent: id, depth: depth + 1 });
      }
      if (nodes.length % 20 === 0) {
        progress('nodes', nodes.length);
        await pause();
      }
    }
    if (onlyBundledFonts) fontSafe.add(board.id);
  }
  progress('nodes', nodes.length);
  await pause();
  progress('assets', 0);
  const { assets, bytes } = await resolveAssets(media, request, job, report, progress);
  for (const [index, { shape, node }] of richShapes.entries()) {
    job.throwIfCancelled();
    if (!('value' in node.text) || !node.text.value.rich) continue;
    const { characters, rich } = node.text.value;
    if (sourceRenderer === 'wasm' && index < 8 && !shape.rotation && !shape.flipX && !shape.flipY) {
      try {
        const svg = await waitFor(shape.export({ type: 'svg', scale: 1 }), job);
        rich.lineBaselines = readSvgBaselines(svg, characters);
      } catch { job.throwIfCancelled(); }
    }
    if (!rich.lineBaselines) report(node.id, 'TEXT_LAYOUT_UNVERIFIED', 'text.rich.lineBaselines',
      'Native line baselines were unavailable for this text; browser text flow will be used.', 'Review wrapping and positioning in the browser.');
  }
  const native = request.options.native ? await nativeEvidence(host, selection, request, fontSafe, sourceRenderer, job, report, progress) : [];
  progress('validate', 0);
  await pause();
  job.throwIfCancelled();
  if (host.currentFile?.id !== scope.fileId || host.currentFile.revn !== revision || host.currentPage?.id !== scope.pageId) {
    throw new CaptureError('stale-selection');
  }
  const ir: DesignIR = {
    schemaVersion: 1, sourceVersion: host.version, source: scope, sourceRenderer,
    boards, nodes, components: [], tokens, assets, interactions: [], diagnostics: diagnostics.sort(compareIds),
  };
  const payload = { irJson: JSON.stringify(ir, null, 2), bytes, native };
  if (!parseIR(payload.irJson).ok || !payloadSchema.safeParse(payload).success) throw new CaptureError('capture-failed');
  return payload;
}
