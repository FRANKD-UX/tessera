import type { DesignIR, Diagnostic, Node, RichText } from '@tessera/ir';
import { singleLineBaseline } from './typography';
import { fontFace, fontFaces } from './fonts';
import type { FontFace } from './fonts';
import { textFlowComponent } from './text-flow';

export const compilerVersion = '0.3.2';

export type LocalImage = { file: string; width: number; height: number } | { issue: 'missing' | 'invalid' | 'not-approved' };
export type FilePlan = {
  files: Record<string, string>;
  sourceMap: Record<string, string>;
  images: string[];
  usesFont: boolean;
  fonts: FontFace[];
  diagnostics: Diagnostic[];
};
type Report = (nodeId: string, code: string, path: string, reason: string, resolution: string, severity?: Diagnostic['severity']) => void;

function observation<T>(field: { value: T } | { state: string } | undefined): T | undefined {
  return field && 'value' in field ? field.value : undefined;
}

function stringLiteral(value: string) {
  return JSON.stringify(value).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
}

function boardFile(shape: Node) {
  const label = (observation(shape.name) ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36);
  return `board-${label || 'untitled'}-${shape.sourceId.toLowerCase()}`;
}

function withOpacity(hex: string, opacity: number) {
  if (opacity === 1) return hex;
  const [r, g, b, a = 255] = hex.slice(1).match(/../g)!.map(pair => Number.parseInt(pair, 16));
  return `rgba(${r}, ${g}, ${b}, ${(a / 255) * opacity})`;
}

function renderPaint(node: Node, declarations: string[], images: ReadonlyMap<string, LocalImage>, report: Report) {
  const fills = observation(node.paint.fills);
  if (!fills?.length) return undefined;
  if (fills.length > 1) report(node.id, 'PAINT_LAYERS', 'paint.fills', 'M2 emits only the first paint slot.', 'Review overlapping paint in Penpot before using the partial export.');
  const fill = observation(fills[0]);
  if (!fill) return undefined; // The captured observation carries its own diagnostic.
  const opacity = observation(fill.opacity);
  if (opacity === undefined) {
    report(node.id, 'PAINT_OPACITY', 'paint.fills.0.opacity', 'The first paint has no usable opacity value and was omitted.', 'Choose a fill with a known opacity.');
    return undefined;
  }
  if (fill.kind === 'solid') {
    declarations.push(`${node.type === 'text' ? 'color' : 'background-color'}: ${withOpacity(fill.color, opacity)}`);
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

function renderText(node: Node, declarations: string[], report: Report) {
  const text = observation(node.text);
  if (!text) return undefined;
  const typography = observation(text.typography);
  if (!typography || typography.fontId !== 'sourcesanspro' || observation(text.fontFamily) !== 'sourcesanspro' ||
      typography.fontStyle !== 'normal' || typography.fontWeight !== 400 || !/^[ -~]*$/.test(text.characters)) {
    report(node.id, 'TEXT_FALLBACK', 'text.typography', 'The uniform bundled Source Sans Pro Regular path does not cover this text. Characters remain editable with browser typography.', 'Use the bundled regular face and simple Latin text or set the type styling in the exported source.');
    declarations.push('white-space: pre-wrap');
    return undefined;
  }
  declarations.push('font-family: "Tessera Source Sans Pro", sans-serif',
    `font-size: ${typography.fontSize}px`, `line-height: ${typography.lineHeight}`, `letter-spacing: ${typography.letterSpacing}px`,
    `text-align: ${typography.align}`, 'font-weight: 400', 'font-style: normal', 'text-rendering: geometricPrecision', 'white-space: break-spaces');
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

function renderRich(node: Node, characters: string, rich: RichText, selector: string, rules: string[], fonts: Set<FontFace>, report: Report) {
  const baselines = rich.lineBaselines;
  const first = baselines?.[0];
  const steps = baselines && baselines.length > 1 ? baselines.slice(1).map((value, index) => value - baselines[index]!) : [];
  const runs = rich.paragraphs.flatMap(paragraph => paragraph.runs);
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
        `letter-spacing: ${run.letterSpacing}px`, `text-decoration: ${run.decoration}`, `color: ${withOpacity(run.color, run.opacity)}`,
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
  const plan: FilePlan = { files: {}, sourceMap: {}, images: [], usesFont: false, fonts: [], diagnostics: [...ir.diagnostics] };
  const report: Report = (id, code, path, reason, resolution, severity = 'warning') => {
    plan.diagnostics.push({ id: `export:${id}:${code}`, code, sourceIds: [id], path, reason, resolution, severity, fidelityLoss: severity !== 'info' });
  };
  const board = ir.boards[0]!;
  if (ir.boards.length !== 1) {
    report(board.id, 'ONE_BOARD', 'boards', 'M2 generates one editable board per project.', 'Select exactly one board and recapture.', 'fatal');
    return plan;
  }
  if (plan.diagnostics.some(item => item.severity === 'fatal')) return plan;

  const nodes = new Map(ir.nodes.map(node => [node.id, node]));
  const root = nodes.get(board.root)!;
  const stem = boardFile(root);
  const pagePath = `src/pages/${stem}.tsx`;
  const layerPath = 'src/components/layers.tsx';
  const cssPath = `src/styles/${stem}.module.css`;
  const cssImport = `import styles from '../styles/${stem}.module.css';`;
  const layerSource: string[] = [];
  const layerRules: string[] = [];
  const usedImages = new Set<string>();
  const layerNames = new Map<string, string>();
  let counter = 0;
  let usesBaseline = false;
  let usesRichText = false;
  const fonts = new Set<FontFace>();
  const hasWebglBaselines = ir.sourceVersion === '2.20.0' && ir.sourceRenderer === 'wasm';

  report(board.id, 'FIXED_BOARD', 'boards.viewport', 'The board uses its captured pixel viewport.', 'Review the exported layout at the authored dimensions.', 'info');

  function renderNode(node: Node, parent?: Node): string {
    const index = counter++;
    const selector = `layer${index}`;
    const component = `Layer${index}`;
    const supported = ['board', 'group', 'rectangle', 'ellipse', 'text', 'image'].includes(node.type);
    const size = parent ? node.geometry.pageBounds : board;
    const text = node.type === 'text' ? observation(node.text) : undefined;
    const rich = text?.rich;
    const declarations = [parent ? 'position: absolute' : 'position: relative',
      rich?.grow === 'auto-width' ? 'width: max-content' : `width: ${size.width}px`,
      rich && rich.grow !== 'fixed' ? `min-height: ${size.height}px` : `height: ${size.height}px`];
    if (rich?.grow === 'auto-width') declarations.push(`min-width: ${size.width}px`, 'white-space: pre');
    if (rich) {
      const position = { top: 'flex-start', center: 'center', bottom: 'flex-end' }[rich.verticalAlign];
      declarations.push('display: flex', 'flex-direction: column', `justify-content: ${position}`);
    }
    if (parent) {
      const measured = position(node, parent, report);
      declarations.push(`left: ${measured.x}px`, `top: ${measured.y}px`);
    }
    if (node.layout.state !== 'absent') report(node.id, 'FIXED_PLACEMENT_FALLBACK', 'layout', 'Authored layout behavior is replaced by measured fixed placement.', 'Review the static result; flex and grid behavior are not emitted in M2.');
    const transformed = observation(node.geometry.rotation) || observation(node.geometry.flipX) ||
      observation(node.geometry.flipY) || observation(node.geometry.matrix);
    if (transformed) {
      report(node.id, 'TRANSFORM_FALLBACK', 'geometry', 'The authored transform was not applied to the measured bounds.', 'Use an untransformed layer or review the partial export.');
    }
    if (observation(node.visible) === false) declarations.push('display: none');
    const opacity = observation(node.paint.opacity);
    if (opacity !== undefined && opacity !== 1) declarations.push(`opacity: ${opacity}`);
    if (observation(node.paint.clipContent)) declarations.push('overflow: hidden');
    const radii = observation(node.paint.cornerRadii);
    if (node.type === 'ellipse') declarations.push('border-radius: 50%');
    else if (radii?.some(radius => radius > 0)) declarations.push(`border-radius: ${radii.map(radius => `${radius}px`).join(' ')}`);
    if (!supported) report(node.id, 'SHAPE_FALLBACK', 'type', 'The layer is represented by an unpainted wrapper at its measured position.', 'Qualify the original shape before relying on this export.');
    const paint = supported ? renderPaint(node, declarations, images, report) : undefined;
    const typography = node.type === 'text' && !rich ? renderText(node, declarations, report) : undefined;
    let baseline: number | undefined;
    if (typography) {
      fonts.add(fontFaces[0]);
      const bounds = text?.layoutBounds;
      if (hasWebglBaselines && text?.characters.trim()) {
        if (!transformed && bounds && bounds.width <= size.width + 0.02 && node.children.length === 0) {
          baseline = singleLineBaseline(typography.fontSize, typography.lineHeight, bounds.height);
        }
        if (baseline === undefined) {
          report(node.id, 'TEXT_BASELINE_UNVERIFIED', 'text.layoutBounds', 'A single WebGL text line could not be verified. Browser line positioning is preserved.', 'Review wrapped or transformed text in the partial export.');
        } else {
          declarations.push(`--tessera-baseline: ${baseline}px`);
          usesBaseline = true;
        }
      }
    }
    layerRules.push(rule(selector, declarations));
    plan.sourceMap[node.id] = parent ? layerPath : pagePath;

    const image = paint ? `<img className={styles.imageFill} alt="" src={new URL('../assets/${paint}', import.meta.url).href} />` : '';
    if (paint) usedImages.add(paint);
    const literal = text ? `{${stringLiteral(text.characters)}}` : '';
    if (rich) usesRichText = true;
    const editableText = rich ? renderRich(node, text!.characters, rich, selector, layerRules, fonts, report)
      : baseline === undefined ? literal : `<span className={styles.baselineText}>${literal}</span>`;
    const contents = [image, editableText,
      ...node.children.map(id => renderNode(nodes.get(id)!, node))].filter(Boolean);
    const tag = parent ? node.type === 'text' && !rich && node.children.length === 0 ? 'p' : 'div' : 'main';
    const element = `<${tag} className={styles.${selector}} data-source-id=${stringLiteral(node.id)}>`;
    const jsx = [`    ${element}`, ...contents.map(line => `      ${line}`), `    </${tag}>`].join('\n');
    if (!parent) return jsx;
    layerNames.set(node.id, component);
    layerSource.push(`export function ${component}() {\n  return (\n${jsx}\n  );\n}`);
    return `<${component} />`;
  }

  const view = renderNode(root);
  const pageLayers = root.children.map(id => layerNames.get(id)!);
  const pageImports = pageLayers.length ? `\nimport { ${pageLayers.join(', ')} } from '../components/layers';` : '';
  plan.files[pagePath] = `${cssImport}${pageImports}\n\nexport default function BoardPage() {\n  return (\n${view}\n  );\n}\n`;
  const richImport = usesRichText ? '\nimport { TextFlow } from \'./TextFlow\';' : '';
  if (layerSource.length) plan.files[layerPath] = `${cssImport}${richImport}\n\n${layerSource.join('\n\n')}\n`;
  if (usesRichText) plan.files['src/components/TextFlow.tsx'] = textFlowComponent;
  const base = ':global(body) { margin: 0; }\n:global(p) { margin: 0; }';
  plan.fonts = fontFaces.filter(face => fonts.has(face));
  plan.usesFont = plan.fonts.length > 0;
  const font = plan.fonts.map(face => `\n\n@font-face {\n  font-family: "${face.family}";\n  src: url('../assets/${face.file}') format('woff');\n  font-style: ${face.style};\n  font-weight: ${face.weight};\n  font-display: block;\n}`).join('');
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
  }
}` : '';
  const flow = usesRichText ? '\n\n.richFlow { position: relative; top: var(--tessera-flow-shift, 0px); white-space: inherit; text-rendering: auto; filter: opacity(1); font-synthesis: none; }\n.richFlow p { margin: 0; white-space: break-spaces; }\n.baselineMarker { display: inline-block; inline-size: 0; block-size: 0; vertical-align: baseline; }' : '';
  plan.files[cssPath] = `${base}${font}${image}${baselineCss}${flow}\n\n${layerRules.join('\n\n')}\n`;
  plan.files['src/App.tsx'] = `import BoardPage from './pages/${stem}';\n\nexport default function App() {\n  return <BoardPage />;\n}\n`;
  plan.sourceMap[board.id] = pagePath;
  plan.images = [...usedImages].sort();
  return plan;
}
