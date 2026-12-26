import type { DesignIR, Diagnostic, Node, RichText } from '@tessera/ir';
import { singleLineBaseline, webglBaselineScale } from './typography';
import { fontFace, fontFaces } from './fonts';
import type { FontFace } from './fonts';
import { textFlowComponent } from './text-flow';
import { hasTransform, maskRadii, renderEffects, renderSvgPaint, simpleTransform } from './effects';
import { observation, stringLiteral, withOpacity, withTokenOpacity } from './style-values';
import { compileTokens } from './tokens';
import type { PropertyToken } from './tokens';
import { emitComponents } from './component-emission';
import type { Layer } from './component-emission';
import { layoutOrder, nativeStyles, supportsAutoGrid, validContainer } from './native-layout';
import { responsivePage } from './responsive-page';
import { navigationCss, navigationRuntime, resolveDelays, resolveLinks } from './navigation';
import { resolveOverlayActions } from './overlay-actions';
import { overlayCss, overlayRuntime } from './overlay-runtime';
import { motionRuntime } from './motion-runtime';
import { inkCoverage, inkFilterModule } from './ink-coverage';
import { routedPage } from './routed-page';

export const compilerVersion = '0.4.6';

export type LocalImage = { file: string; width: number; height: number } | { issue: 'missing' | 'invalid' | 'not-approved' };
export type FilePlan = {
  files: Record<string, string>;
  sourceMap: Record<string, string>;
  images: string[];
  usesFont: boolean;
  fonts: FontFace[];
  diagnostics: Diagnostic[];
  visualFeatures: string[];
};
type Report = (nodeId: string, code: string, path: string, reason: string, resolution: string, severity?: Diagnostic['severity']) => void;

function boardFile(shape: Node) {
  const label = (observation(shape.name) ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36);
  return `board-${label || 'untitled'}-${shape.sourceId.toLowerCase()}`;
}

function opaqueFillColor(node: Node) {
  const fills = observation(node.paint.fills);
  const fill = observation(fills?.[0]);
  if (fills?.length === 1 && fill?.kind === 'solid' && observation(fill.opacity) === 1 &&
      /^#[0-9a-f]{6}(?:ff)?$/i.test(fill.color)) return fill.color;
  return undefined;
}

function luminance(hex: string) {
  const [red, green, blue] = hex.slice(1, 7).match(/../g)!.map(pair => {
    const channel = Number.parseInt(pair, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}

function renderPaint(node: Node, declarations: string[], images: ReadonlyMap<string, LocalImage>, token: PropertyToken, report: Report) {
  const fills = observation(node.paint.fills);
  if (!fills?.length) return undefined;
  if (fills.length > 1) report(node.id, 'PAINT_LAYERS', 'paint.fills', 'This shape or image stack can emit only its first paint slot.', 'Review overlapping paint in Penpot before using the partial export.');
  const fill = observation(fills[0]);
  if (!fill) return undefined; // The captured observation carries its own diagnostic.
  const opacity = observation(fill.opacity);
  if (opacity === undefined) {
    report(node.id, 'PAINT_OPACITY', 'paint.fills.0.opacity', 'The first paint has no usable opacity value and was omitted.', 'Choose a fill with a known opacity.');
    return undefined;
  }
  if (fill.kind === 'solid') {
    declarations.push(`${node.type === 'text' ? 'color' : 'background-color'}: ${withTokenOpacity(token('fill', fill.color, 'color'), opacity)}`);
    return undefined;
  }
  if (fill.kind === 'gradient') {
    report(node.id, 'GRADIENT_GEOMETRY', 'paint.fills.0', 'This gradient is outside the supported vector and surface cases.', 'Review the original gradient in Penpot.');
    return undefined;
  }
  const id = observation(fill.asset);
  if (!id) {
    if (fill.asset.state === 'absent') report(node.id, 'IMAGE_BYTES_MISSING', 'paint.fills.0.asset', 'No captured asset is associated with this image fill. Its paint was omitted.', 'Recapture the image or review the partial export.');
    return undefined;
  }
  const image = images.get(id);
  if (!image || 'issue' in image) {
    const issue = image?.issue ?? 'missing';
    const findings = {
      missing: ['IMAGE_BYTES_MISSING', 'Usable image bytes are missing or the browser could not decode them.', 'Recapture a readable PNG or JPEG.'],
      invalid: ['IMAGE_BYTES_INVALID', 'The image attachment does not match its captured integrity or format.', 'Recapture the board and supply a valid image.'],
      'not-approved': ['IMAGE_NOT_APPROVED', 'Redistribution was not approved for this image.', 'Confirm ownership or redistribution permission, or omit the image.'],
    } as const;
    const [code, reason, resolution] = findings[issue];
    report(node.id, code, 'paint.fills.0.asset', `${reason} Its paint was omitted.`, resolution);
    return undefined;
  }
  const { width, height } = node.geometry.pageBounds;
  if ((node.type !== 'rectangle' && node.type !== 'image') ||
      width <= 0 || height <= 0 || Math.abs(height - width * image.height / image.width) > 0.01 || opacity !== 1 ||
      (fill.crop.state !== 'absent' && fill.crop.state !== 'unavailable')) {
    report(node.id, 'IMAGE_GEOMETRY', 'paint.fills.0', 'This image fit, crop, opacity or shape is outside the supported same-aspect rectangular case. Its paint was omitted.', 'Use a full-aspect rectangular image fill at 100% fill opacity.');
    return undefined;
  }
  if (!/^image-[a-f0-9]{64}\.(?:png|jpg)$/.test(image.file)) throw new Error('Invalid packaged image path.');
  report(node.id, 'IMAGE_SEMANTICS', 'paint.fills.0.asset', 'This image fill is exported as decorative because no alternative text is available.', 'Add alternative text in the exported application if the image conveys meaning.');
  return image.file;
}

function renderText(node: Node, declarations: string[], fontSize: string, token: PropertyToken, report: Report) {
  const text = observation(node.text);
  if (!text) return undefined;
  const typography = observation(text.typography);
  if (!typography || typography.fontId !== 'sourcesanspro' || observation(text.fontFamily) !== 'sourcesanspro' ||
      typography.fontStyle !== 'normal' || typography.fontWeight !== 400 || !/^[ -~\u2010-\u2015\u2018-\u201d\u2022\u2026]*$/.test(text.characters)) {
    report(node.id, 'TEXT_FALLBACK', 'text.typography', 'The uniform bundled Source Sans Pro Regular path does not cover this text. Characters remain editable with browser typography.', 'Use the bundled regular face and simple Latin text or set the type styling in the exported source.');
    declarations.push('white-space: pre-wrap');
    return undefined;
  }
  declarations.push('font-family: "Tessera Source Sans Pro", sans-serif',
    `font-size: ${fontSize}`, `line-height: ${typography.lineHeight}`, `letter-spacing: ${token('letterSpacing', `${typography.letterSpacing}px`, 'letterSpacing')}`,
    `text-align: ${typography.align}`, 'font-weight: 400',
    'font-style: normal', 'text-rendering: geometricPrecision', 'white-space: break-spaces');
  return typography;
}

function position(node: Node, parent: Node, report: Report) {
  const position = observation(node.geometry.parentPosition);
  if (position) return position;
  report(node.id, 'POSITION_FALLBACK', 'geometry.parentPosition', 'The parent position is unavailable. The measured page-bound difference was used.', 'Review the position in the source and output.');
  return { x: node.geometry.pageBounds.x - parent.geometry.pageBounds.x, y: node.geometry.pageBounds.y - parent.geometry.pageBounds.y };
}

function rule(selector: string, declarations: string[]) {
  return `.${selector} {\n${declarations.map(declaration => `  ${declaration};`).join('\n')}\n}`;
}

function renderRich(node: Node, characters: string, rich: RichText, selector: string, rules: string[], fonts: Set<FontFace>, token: PropertyToken, report: Report) {
  const baselines = rich.lineBaselines;
  const first = baselines?.[0];
  const steps = baselines && baselines.length > 1 ? baselines.slice(1).map((value, index) => value - baselines[index]!) : [];
  const runs = rich.paragraphs.flatMap(paragraph => paragraph.runs);
  const firstRun = runs[0];
  const uniformInk = firstRun && runs.every(run => run.color === firstRun.color && run.opacity === firstRun.opacity)
    ? token('fill', firstRun.color, 'color') : undefined;
  const sharedHeight = runs[0] && runs.every(run => run.fontSize * run.lineHeight === runs[0]!.fontSize * runs[0]!.lineHeight);
  const mean = steps.length ? steps.reduce((total, step) => total + step, 0) / steps.length : undefined;
  const snappedHeight = sharedHeight && mean && steps.every(step => Math.abs(step - mean) <= 1) ? mean : undefined;
  if (steps.length && !snappedHeight) report(node.id, 'TEXT_LINE_ADVANCE', 'text.rich', 'Line advances vary in the reference; authored line heights use browser flow.', 'Review this text at the authored width.');
  let runIndex = 0;
  const paragraphs = rich.paragraphs.map((paragraph, index) => {
    const key = `${selector}Paragraph${index}`;
    const spans = paragraph.runs.map(run => {
      const name = `${selector}Run${runIndex++}`;
      const face = fontFace(run);
      if (face) fonts.add(face);
      rules.push(rule(name, [
        `font-family: ${face ? `"${face.family}", sans-serif` : 'sans-serif'}`, `font-size: ${run.fontSize}px`, `font-weight: ${run.fontWeight}`,
        `font-style: ${run.fontStyle}`, `line-height: ${snappedHeight === undefined ? run.lineHeight : `${snappedHeight}px`}`,
        `letter-spacing: ${run.letterSpacing}px`, `text-decoration: ${run.decoration}`,
        `color: ${uniformInk ? withTokenOpacity(uniformInk, run.opacity) : withOpacity(run.color, run.opacity)}`,
      ]));
      return `<span className={styles.${name}}>{${stringLiteral(characters.slice(run.start, run.end))}}</span>`;
    });
    const style = paragraph.runs[0] ?? runs[0];
    const face = style && fontFace(style);
    rules.push(rule(key, [`text-align: ${paragraph.align}`, ...(style ? [`font-size: ${style.fontSize}px`,
      `font-family: ${face ? `"${face.family}", sans-serif` : 'sans-serif'}`,
      `font-weight: ${style.fontWeight}`, `font-style: ${style.fontStyle}`,
      `line-height: ${snappedHeight === undefined ? style.lineHeight : `${snappedHeight}px`}`] : [])]));
    const marker = index === 0 && first !== undefined ? '<span aria-hidden="true" data-text-baseline className={styles.baselineMarker} />' : '';
    return `<p className={styles.${key}}>${marker}${spans.join('') || '<br />'}</p>`;
  });
  if (runs.some(run => !fontFace(run))) report(node.id, 'FONT_NOT_PACKAGED', 'text.rich.paragraphs', 'One or more exact faces are outside the licensed font catalog; local fallback is used.', 'Review the affected browser text.');
  if (runs.some(run => { const face = fontFace(run); return face && face.id !== run.fontId; })) {
    report(node.id, 'FONT_LOCAL_EDITION', 'text.rich.paragraphs', 'A custom Work Sans Regular run uses the licensed local edition, not the uploaded font bytes.', 'Verify that the local edition matches the authored face.');
  }
  if (rich.paragraphs.some(paragraph => !paragraph.runs.length)) report(node.id, 'TEXT_EMPTY_PARAGRAPH', 'text.rich.paragraphs', 'An empty paragraph uses the adjacent text metrics in the browser.', 'Verify the empty paragraph spacing.');
  return `<TextFlow className={styles.richFlow}${first === undefined ? '' : ` baseline={${first}}`}>${paragraphs.join('\n      ')}</TextFlow>`;
}

/** Lower a validated IR and prequalified asset references without any host, browser, filesystem or network access. */
export function compile(ir: DesignIR, images: ReadonlyMap<string, LocalImage>): FilePlan {
  const plan: FilePlan = { files: {}, sourceMap: {}, images: [], usesFont: false, fonts: [], diagnostics: [...ir.diagnostics], visualFeatures: [] };
  const report: Report = (id, code, path, reason, resolution, severity = 'warning') => {
    plan.diagnostics.push({ id: `export:${id}:${code}:${path}`, code, sourceIds: [id], path, reason, resolution, severity, fidelityLoss: severity !== 'info' });
  };
  const overlayIds = new Set(ir.overlays?.targets.map(target => target.boardId));
  const pageBoards = ir.boards.filter(board => !overlayIds.has(board.id));
  const overlayBoards = ir.boards.filter(board => overlayIds.has(board.id));
  const board = pageBoards[0]!;
  const mapping = ir.routes?.pages.flatMap(page => page.viewports) ?? ir.responsive;
  if (pageBoards.length !== 1 && !mapping) {
    report(board.id, 'ONE_BOARD', 'boards', 'Multiple boards need an explicit viewport mapping.', 'Select one board or configure the three captured viewport ranges.', 'fatal');
    return plan;
  }
  if (plan.diagnostics.some(item => item.severity === 'fatal')) return plan;

  const nodes = new Map(ir.nodes.map(node => [node.id, node]));
  const flows = new Map(ir.nodes.filter(node => validContainer(node, node.children.map(id => nodes.get(id)!)))
    .map(node => [node.id, node.flow!]));
  const boards = mapping ? mapping.map(item => pageBoards.find(board => board.id === item.boardId)!) : [board];
  if (mapping && boards.some(item => !flows.has(item.root))) {
    report(board.id, 'RESPONSIVE_FLOW_UNAVAILABLE', 'responsive', 'All mapped boards need compatible native root layout.',
      'Review transformed children, invalid cells or incomplete root layout metadata.', 'fatal');
    return plan;
  }
  const root = nodes.get(board.root)!;
  const tokens = compileTokens(ir, report);
  const links = resolveLinks(ir, report);
  const overlayActions = resolveOverlayActions(ir, links, report);
  const delays = resolveDelays(ir, report);
  const routeMotion = delays.size > 0 || [...links.values()].some(action => action.kind === 'internal' && action.animation);
  const overlayMotion = [...overlayActions.values()].some(action => [action.click, action.enter, action.leave].some(command =>
    command && (command.kind === 'close-overlay' ? command.animation : command.placement.animation)));
  const hasOverlays = overlayBoards.length > 0;
  const inkFilters = new Map<string, string>();
  function textBackdrop(node: Node, root: Node, parent?: Node) {
    const bounds = node.geometry.pageBounds;
    for (let ancestor = parent; ancestor; ancestor = nodes.get(ancestor.parent ?? '')) {
      if (ancestor === root) break;
      const { opacity, blur, blend } = ancestor.paint;
      if ((observation(opacity) ?? 1) !== 1 || observation(blur) || observation(blend) || hasTransform(ancestor)) break;
      const color = opaqueFillColor(ancestor);
      const box = ancestor.geometry.pageBounds;
      const contained = bounds.x >= box.x - .02 && bounds.y >= box.y - .02 &&
        bounds.x + bounds.width <= box.x + box.width + .02 && bounds.y + bounds.height <= box.y + box.height + .02;
      if (color && contained) return { node: ancestor, color };
    }
    return { node: root, color: opaqueFillColor(root) };
  }
  const stem = ir.routes ? 'routed-pages' : ir.responsive ? 'responsive-board' : boardFile(root);
  const pagePath = `src/pages/${stem}.tsx`;
  const layerPath = 'src/components/layers.tsx';
  const cssPath = `src/styles/${stem}.module.css`;
  const cssImport = `import styles from '../styles/${stem}.module.css';`;
  const layerSource = new Map<string, string>();
  const lowered = new Map<string, Layer>();
  const usedImages = new Set<string>();
  const layerNames = new Map<string, string>();
  let counter = 0;
  let usesBaseline = false;
  let usesRichText = false;
  let usesSvgPaint = false;
  const gradientRoots = new Set<string>();
  let layerGradient = false;
  const visualFeatures = new Set<string>();
  const fonts = new Set<FontFace>();
  const hasWebglBaselines = ir.sourceVersion === '2.20.0' && ir.sourceRenderer === 'wasm';

  for (const viewport of boards) report(viewport.id, mapping ? 'MAPPED_VIEWPORT' : flows.has(viewport.root) ? 'NATIVE_VIEWPORT' : 'FIXED_BOARD',
    'boards.viewport', mapping ? 'The authored board is mapped to an explicit CSS viewport range.' : flows.has(viewport.root)
      ? 'The board uses native layout with its captured width as the maximum inline size.' : 'The board uses its captured pixel viewport.',
    'Review the exported layout at the authored dimensions.', 'info');

  function renderNode(node: Node, viewport: DesignIR['boards'][number], parent?: Node, maskSource = false): string {
    const layerRules: string[] = [];
    const index = counter++;
    const selector = `layer${index}`;
    const component = `Layer${index}`;
    const transformed = hasTransform(node);
    const rotate = simpleTransform(node, parent);
    const flow = flows.get(node.id);
    const parentFlow = parent && flows.get(parent.id);
    const orderedChildren = layoutOrder(flow, node.children.map(id => nodes.get(id)!));
    const autoGrid = parentFlow && parent ? supportsAutoGrid(parentFlow, layoutOrder(parentFlow, parent.children.map(id => nodes.get(id)!))) : false;
    const vector = node.type === 'path' && !transformed && !node.children.length ? observation(node.geometry.pathData) : undefined;
    const supported = vector || ['board', 'group', 'rectangle', 'ellipse', 'text', 'image'].includes(node.type);
    const size = rotate ? node.geometry.localSize! : parent ? node.geometry.pageBounds : viewport;
    const effectFinding = (code: string, path: string, reason: string) => report(node.id, code, path, reason, 'Review the original effect in Penpot.');
    const text = node.type === 'text' ? observation(node.text) : undefined;
    const rich = text?.rich;
    const binding = tokens.properties(node);
    const token = binding.get;
    const constraints = Boolean(parent && node.constraints && (node.constraints.horizontal && node.constraints.horizontal !== 'left' ||
      node.constraints.vertical && node.constraints.vertical !== 'top'));
    const measured = parent && (!parentFlow || node.flowItem?.absolute) ? position(node, parent, report) : undefined;
    const offset = measured && { x: measured.x + (rotate ? (node.geometry.pageBounds.width - size.width) / 2 : 0),
      y: measured.y + (rotate ? (node.geometry.pageBounds.height - size.height) / 2 : 0) };
    const native = flow || parentFlow || constraints ? nativeStyles(node, parent, flow, parentFlow, size, offset, autoGrid, token, effectFinding) : undefined;
    const resizable = parent && !transformed && !node.children.length && (node.type === 'rectangle' || node.type === 'ellipse');
    const width = !native && resizable ? token('width', `${size.width}px`, 'sizing', 'dimension') : `${size.width}px`;
    const height = !native && resizable ? token('height', `${size.height}px`, 'sizing', 'dimension') : `${size.height}px`;
    const declarations = native ? [...native.box, ...native.container, ...native.placement] : [parent ? 'position: absolute' : 'position: relative',
      rich?.grow === 'auto-width' ? 'width: max-content' : `width: ${width}`,
      rich && rich.grow !== 'fixed' ? `min-height: ${size.height}px` : `height: ${height}`];
    if (mapping && !parent && !overlayIds.has(viewport.id)) declarations.splice(1, 1, 'width: 100%');
    if (rich?.grow === 'auto-width' && !native) declarations.push(`min-width: ${size.width}px`, 'white-space: pre');
    if (rich) {
      const position = { top: 'flex-start', center: 'center', bottom: 'flex-end' }[rich.verticalAlign];
      declarations.push('display: flex', 'flex-direction: column', `justify-content: ${position}`);
    }
    if (!native && offset) declarations.push(`left: ${offset.x}px`, `top: ${offset.y}px`);
    if (flow) visualFeatures.add(`native CSS ${flow.kind}`);
    if (node.layout.state !== 'absent' || node.flow && !flow) {
      report(node.id, 'FIXED_PLACEMENT_FALLBACK', 'layout', 'This layout lacks complete native item/track metadata or includes incompatible transforms.', 'Review the measured fallback; recapture compatible native input.');
    }
    if (rotate) {
      declarations.push(`transform: rotate(${observation(node.geometry.rotation)}deg)`);
      visualFeatures.add('simple surface rotation');
    }
    else if (transformed) {
      report(node.id, 'TRANSFORM_FALLBACK', 'geometry', 'The authored transform was not applied to the measured bounds.', 'Use an untransformed layer or review the partial export.');
    }
    if (observation(node.visible) === false || maskSource) declarations.push('display: none');
    const opacity = observation(node.paint.opacity);
    const opacityValue = token('opacity', String(opacity ?? 1), 'opacity');
    if (opacityValue !== '1') declarations.push(`opacity: ${opacityValue}`);
    const firstChild = nodes.get(node.children[0] ?? '');
    const masked = observation(node.paint.mask);
    const clipRadii = masked && !transformed ? maskRadii(node, firstChild) : undefined;
    if (clipRadii) visualFeatures.add('opaque rectangular mask clips');
    if (masked && !clipRadii) effectFinding('MASK_GEOMETRY', 'paint.mask', 'Only a first opaque rounded rectangle matching the mask group is emitted as a clip.');
    if (observation(node.paint.clipContent) || clipRadii) declarations.push('overflow: hidden');
    const radii = clipRadii ?? observation(node.paint.cornerRadii);
    if (node.type === 'ellipse') declarations.push('border-radius: 50%');
    else if (radii) {
      const corners = ['borderRadiusTopLeft', 'borderRadiusTopRight', 'borderRadiusBottomRight', 'borderRadiusBottomLeft'];
      const values = radii.map((radius, i) => clipRadii ? `${radius}px` : token(corners[i]!, `${radius}px`, 'borderRadius'));
      if (values.some(radius => radius !== '0px')) declarations.push(`border-radius: ${values.join(' ')}`);
    }
    if (!supported) report(node.id, 'SHAPE_FALLBACK', 'type', 'The layer is represented by an unpainted wrapper at its measured position.', 'Qualify the original shape before relying on this export.');
    const fills = observation(node.paint.fills)?.map(observation) ?? [];
    const svgSurface = ['board', 'rectangle', 'ellipse'].includes(node.type) && !fills.some(fill => fill?.kind === 'image') &&
      (fills.length > 1 || fills.some(fill => fill?.kind === 'gradient'));
    const svg = vector || svgSurface ? renderSvgPaint(node, size, vector, fills, token, effectFinding) : undefined;
    if (svg?.markup) usesSvgPaint = true;
    if (svg?.usesGradient) {
      if (parent) layerGradient = true;
      else gradientRoots.add(node.id);
      visualFeatures.add('editable linear and radial gradient paint');
    }
    if (svg?.markup && vector) visualFeatures.add('editable SVG paths');
    if (svg?.markup && fills.length > 1) visualFeatures.add('ordered solid and gradient fill stacks');
    if (vector && fills.some(fill => fill?.kind === 'image')) effectFinding('VECTOR_IMAGE_FILL', 'paint.fills', 'Vector image fills are omitted.');
    const paint = supported && !svg ? renderPaint(node, declarations, images, token, report) : undefined;
    const inset = renderEffects(node, declarations, selector, hasWebglBaselines, visualFeatures, token, effectFinding);
    const simple = observation(text?.typography);
    const fontSize = simple ? token('fontSize', `${simple.fontSize}px`, 'fontSizes') : '';
    const typography = node.type === 'text' && !rich ? renderText(node, declarations, fontSize, token, report) : undefined;
    let baseline: number | undefined;
    if (typography) {
      fonts.add(fontFaces[0]);
      const bounds = text?.layoutBounds;
      if (native?.fluidText) declarations.push('white-space: pre-wrap');
      if (hasWebglBaselines && text?.characters.trim() && !native?.fluidText) {
        if (!transformed && bounds && bounds.width <= size.width + 0.02 && node.children.length === 0) {
          baseline = singleLineBaseline(typography.fontSize, typography.lineHeight, bounds.height);
        }
        if (baseline === undefined) {
          report(node.id, 'TEXT_BASELINE_UNVERIFIED', 'text.layoutBounds', 'A single WebGL text line could not be verified. Browser line positioning is preserved.', 'Review wrapped or transformed text in the partial export.');
        } else {
          const scale = webglBaselineScale(typography.lineHeight);
          const anchor = fontSize.startsWith('var(') ? `round(nearest, calc(${fontSize} * ${scale}), 1px)` : `${baseline}px`;
          declarations.push(`--tessera-baseline: ${anchor}`);
          // Chrome's composited light glyph edges are softer than the Penpot WebGL reference.
          // Overlap the same ink at zero offset to increase edge coverage without changing glyph geometry.
          const ink = opaqueFillColor(node);
          const backdrop = textBackdrop(node, nodes.get(viewport.root)!, parent);
          if (ink && backdrop.color && tokens.themeCount > 1) {
            for (const context of tokens.contexts) {
              if (luminance(tokens.appearance(backdrop.node, 'fill', backdrop.color, context)) <= 0.1 &&
                  luminance(tokens.appearance(node, 'fill', ink, context)) >= 0.45) {
                layerRules.push(`:global([data-tessera-theme="${context.key}"]) .${selector} { --tessera-glyph-coverage: 0 0 currentColor; }`);
              }
            }
          } else if (ink && backdrop.color && luminance(backdrop.color) <= 0.1 && luminance(ink) >= 0.45) {
            declarations.push('--tessera-glyph-coverage: 0 0 currentColor');
          }
          usesBaseline = true;
        }
      }
    }
    layerRules.push(rule(selector, declarations));
    if (inset) layerRules.push(rule(inset.selector, inset.declarations));
    plan.sourceMap[node.id] = parent ? layerPath : overlayIds.has(viewport.id) ? 'src/pages/overlay-boards.tsx' : pagePath;

    const image = paint ? `<img className={styles.imageFill} alt="" src={new URL('../assets/${paint}', import.meta.url).href} />` : '';
    if (paint) usedImages.add(paint);
    const literal = text ? `{${stringLiteral(text.characters)}}` : '';
    if (rich) usesRichText = true;
    const editableText = rich ? renderRich(node, text!.characters, rich, selector, layerRules, fonts, token, report)
      : baseline === undefined ? literal : `<span className={styles.baselineText}>${literal}</span>`;
    const measuredWrap = rich?.grow === 'fixed' && (rich.lineBaselines?.length ?? 0) > 1 && !text?.characters.includes('\n');
    if (mapping && hasWebglBaselines && rich?.lineBaselines && !transformed && (native?.fluidText || measuredWrap)) {
      const runs = rich.paragraphs.flatMap(paragraph => paragraph.runs);
      const first = runs[0];
      if (first && runs.every(run => run.fontId === 'sourcesanspro' && run.color === first.color && run.opacity === 1)) {
        const backdrop = textBackdrop(node, nodes.get(viewport.root)!, parent);
        if (backdrop.color) for (const context of tokens.contexts) {
          const filter = inkCoverage(tokens.appearance(node, 'fill', first.color, context),
            tokens.appearance(backdrop.node, 'fill', backdrop.color, context));
          if (!filter) continue;
          inkFilters.set(filter.id, filter.table);
          const scope = tokens.available ? `:global([data-tessera-theme="${context.key}"]) ` : '';
          layerRules.push(`${scope}.${selector} { --tessera-ink-filter: url(#${filter.id}); }`);
        }
      }
    }
    binding.finish();
    const tag = parent ? node.type === 'text' && !rich && node.children.length === 0 ? 'p' : 'div' : overlayIds.has(viewport.id) ? 'div' : 'main';
    const action = overlayActions.get(node.id) ?? links.get(node.id);
    lowered.set(node.id, { node, selector, functionName: component, tag, declarations, rules: layerRules,
      image: paint, text: text?.characters, baseline: baseline !== undefined, inset, rich: Boolean(rich),
      placement: native?.placement, orderedChildren: flow ? orderedChildren.map(child => child.id) : undefined,
      complex: Boolean(rich || svg?.markup || clipRadii), navigation: action });
    const contents = [image, svg?.markup, inset ? `<div aria-hidden="true" className={styles.${inset.selector}} />` : '', editableText,
      ...orderedChildren.map(child => renderNode(child, viewport, node, Boolean(clipRadii && child.id === firstChild?.id)))].filter(Boolean);
    const element = action ? `<NavigationTarget as=${stringLiteral(tag)} action={${JSON.stringify(action)}}` : `<${tag}`;
    const jsx = [`    ${element} className={styles.${selector}} data-source-id=${stringLiteral(node.id)}>`, ...contents.map(line => `      ${line}`),
      `    </${action ? 'NavigationTarget' : tag}>`].join('\n');
    if (!parent) return `${svg?.usesGradient ? '  const paintId = useId();\n' : ''}  return (\n${jsx}\n  );`;
    layerNames.set(node.id, component);
    layerSource.set(node.id, `export function ${component}() {\n${svg?.usesGradient ? '  const paintId = useId();\n' : ''}  return (\n${jsx}\n  );\n}`);
    return `<${component} />`;
  }

  const roots = boards.map(board => nodes.get(board.root)!);
  const views = boards.map((board, index) => renderNode(roots[index]!, board));
  const overlayRoots = overlayBoards.map(board => nodes.get(board.root)!);
  const overlayViews = overlayBoards.map((board, index) => renderNode(overlayRoots[index]!, board));
  const reusable = emitComponents(ir, lowered, cssPath, report);
  Object.assign(plan.files, reusable.files);
  Object.assign(plan.sourceMap, reusable.sourceMap);
  if (reusable.evidence.length) visualFeatures.add('definition-backed reusable React components');
  const renderedLayers = [...layerSource].flatMap(([id, source]) => reusable.discarded.has(id) ? [] : [reusable.replaced.get(id) ?? source]);
  const layerRules = [...lowered].flatMap(([id, layer]) => reusable.sourceMap[id] ? [] : layer.rules);
  const importLayers = (roots: Node[]) => {
    const layers = roots.flatMap(root => root.children.map(id => layerNames.get(id)!));
    return layers.length ? `\nimport { ${layers.join(', ')} } from '../components/layers';` : '';
  };
  const pageImports = importLayers(roots);
  const reactImport = `import { useId } from 'react';\n`;
  const scopeImport = hasOverlays ? `\nimport { OverlayScope } from '../overlays';` : '';
  const imports = `${cssImport}${pageImports}${scopeImport}`;
  const pageUsesId = roots.some(root => gradientRoots.has(root.id));
  const responsive = ir.responsive && responsivePage(ir.responsive, views, imports, pageUsesId, hasOverlays);
  const routed = ir.routes && routedPage(ir.routes, views, imports, pageUsesId, hasOverlays, routeMotion ? { delays } : undefined);
  const single = hasOverlays ? `function Canvas() {\n${views[0]}\n}\n\nexport default function BoardPage() { return <OverlayScope width={${board.width}}><Canvas /></OverlayScope>; }`
    : `export default function BoardPage() {\n${views[0]}\n}`;
  plan.files[pagePath] = routed?.source ?? responsive?.page ?? `${pageUsesId ? reactImport : ''}${imports}\n\n${single}\n`;
  if (ir.routes || hasOverlays) {
    plan.files['src/navigation.tsx'] = navigationRuntime(ir.routes?.landing, hasOverlays, routeMotion);
    plan.files['src/navigation.module.css'] = navigationCss;
    if (ir.routes) visualFeatures.add('authored links with accessible client routing');
  }
  if (hasOverlays) {
    const definitions = overlayBoards.map((board, index) => {
      const target = ir.overlays!.targets.find(target => target.boardId === board.id)!;
      return `  [${stringLiteral(board.id)}, { name: ${stringLiteral(target.name)}, width: ${board.width}, height: ${board.height}, modal: ${target.mode === 'modal'}, Canvas: Overlay${index} }],`;
    });
    const bodies = overlayViews.map((view, index) => `function Overlay${index}() {\n${view}\n}`).join('\n\n');
    const overlayUsesId = overlayRoots.some(root => gradientRoots.has(root.id));
    plan.files['src/pages/overlay-boards.tsx'] = `${overlayUsesId ? reactImport : ''}${cssImport}${importLayers(overlayRoots)}\n\n${bodies}\n\nexport const overlayBoards = new Map([\n${definitions.join('\n')}\n]);\n`;
    plan.files['src/overlays.tsx'] = overlayRuntime(overlayMotion);
    plan.files['src/overlays.module.css'] = overlayCss;
    visualFeatures.add('authored overlays and accessible controls');
  }
  if (routeMotion || overlayMotion) {
    plan.files['src/motion.ts'] = motionRuntime;
    visualFeatures.add('authored motion or delayed navigation with scoped cleanup');
  }
  const richImport = usesRichText ? '\nimport { TextFlow } from \'./TextFlow\';' : '';
  if (renderedLayers.length) {
    const imports = reusable.imports.length ? `\n${reusable.imports.join('\n')}` : '';
    const navigationImport = renderedLayers.some(source => source.includes('<NavigationTarget')) ? "\nimport { NavigationTarget } from '../navigation';" : '';
    plan.files[layerPath] = `${layerGradient ? reactImport : ''}${cssImport}${richImport}${imports}${navigationImport}\n\n${renderedLayers.join('\n\n')}\n`;
  }
  if (usesRichText) plan.files['src/components/TextFlow.tsx'] = textFlowComponent;
  const base = ':global(body) { margin: 0; }\n:global(p) { margin: 0; }';
  plan.fonts = fontFaces.filter(face => fonts.has(face));
  plan.usesFont = plan.fonts.length > 0;
  const font = plan.fonts.map(face => `\n\n@font-face {\n  font-family: "${face.family}";\n  src: url('../assets/${face.file}') format('woff');\n  font-style: ${face.style};\n  font-weight: ${face.weight};\n  font-display: block;\n}`).join('');
  // Match Penpot's resolved fill when native layout changes the painted box.
  // Cropping with cover would introduce a new crop at intermediate widths.
  const image = usedImages.size ? '\n\n.imageFill { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: fill; border-radius: inherit; }' : '';
  // Anchor the child's alphabetic edge without moving the authored layer box. The identity filter
  // composites this run without LCD color fringes, using the browser's normal glyph hinting.
  const baselineCss = usesBaseline ? `\n\n@supports (text-box-trim: trim-end) and (text-box-edge: text alphabetic) {
  .baselineText {
    position: absolute;
    inset-inline: 0;
    bottom: calc(100% - var(--tessera-baseline));
    text-box-trim: trim-end;
    text-box-edge: text alphabetic;
    white-space: pre;
    text-rendering: auto;
    filter: opacity(1);
    text-shadow: var(--tessera-glyph-coverage, none);
  }
}` : '';
  const flow = usesRichText ? `\n\n.richFlow { position: relative; top: var(--tessera-flow-shift, 0px); white-space: inherit; text-rendering: auto; filter: ${inkFilters.size ? 'var(--tessera-ink-filter, opacity(1))' : 'opacity(1)'}; font-synthesis: none; }\n.richFlow p { margin: 0; white-space: break-spaces; }\n.baselineMarker { display: inline-block; inline-size: 0; block-size: 0; vertical-align: baseline; }` : '';
  const svgPaint = usesSvgPaint ? '\n\n.surfacePaint, .vectorPaint { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }\n.surfacePaint { border-radius: inherit; }\n.vectorPaint { overflow: visible; }' : '';
  const viewportCss = routed?.css ?? responsive?.css;
  plan.files[cssPath] = `${base}${font}${image}${baselineCss}${flow}${svgPaint}\n\n${layerRules.join('\n\n')}${viewportCss ? `\n\n${viewportCss}` : ''}\n`;
  Object.assign(plan.files, tokens.files());
  if (inkFilters.size) plan.files['src/components/InkFilters.tsx'] = inkFilterModule(inkFilters);
  plan.files['src/App.tsx'] = tokens.app(stem, ir.routes ? `tessera-theme:${ir.source.fileId}:${ir.source.pageId}` : undefined, inkFilters.size > 0);
  if (tokens.available) visualFeatures.add('authored design token aliases and bindings');
  if (tokens.themeCount > 1) visualFeatures.add('authored theme presets');
  for (const viewport of boards) plan.sourceMap[viewport.id] = pagePath;
  for (const viewport of overlayBoards) plan.sourceMap[viewport.id] = 'src/pages/overlay-boards.tsx';
  plan.images = [...usedImages].sort();
  plan.visualFeatures = [...visualFeatures].sort();
  return plan;
}
