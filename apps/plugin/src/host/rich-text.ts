import type { Text, TextRange } from '@penpot/plugin-types';
import { limits, sourceId } from '@tessera/ir';
import type { RichRun, RichText } from '@tessera/ir';

export function textNumber(raw: unknown, allowPixels: boolean): number {
  if (typeof raw === 'number') return raw;
  if (typeof raw !== 'string') return Number.NaN;
  const trimmed = raw.trim();
  const numeric = allowPixels ? trimmed.replace(/px$/, '') : trimmed;
  return /^-?(?:\d+\.?\d*|\.\d+)$/.test(numeric) ? Number(numeric) : Number.NaN;
}

function readStyle(range: TextRange): Omit<RichRun, 'start' | 'end'> | undefined {
  const { fontId, fontFamily, fontStyle, fills } = range;
  const fontSize = textNumber(range.fontSize, true);
  const fontWeight = textNumber(range.fontWeight, false);
  const lineHeight = textNumber(range.lineHeight, false);
  const letterSpacing = textNumber(range.letterSpacing, true);
  const decoration = range.textDecoration ?? 'none';
  if (!sourceId.safeParse(fontId).success || fontId === 'mixed' || !fontFamily || fontFamily === 'mixed' || fontFamily.length > limits.name ||
      (fontStyle !== 'normal' && fontStyle !== 'italic') || fontSize <= 0 || fontSize > 512 || !Number.isFinite(fontSize) ||
      !Number.isInteger(fontWeight) || fontWeight < 1 || fontWeight > 1000 ||
      !Number.isFinite(lineHeight) || lineHeight <= 0 || lineHeight > 20 ||
      !Number.isFinite(letterSpacing) || Math.abs(letterSpacing) > 512 ||
      ![undefined, null, 'ltr'].includes(range.direction) || ![undefined, null, 'none'].includes(range.textTransform) ||
      (decoration !== 'none' && decoration !== 'underline' && decoration !== 'line-through') || !Array.isArray(fills) || fills.length !== 1) return undefined;
  const fill = fills[0]!;
  const color = fill.fillColor;
  const opacity = fill.fillOpacity ?? 1;
  if (!color || !/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(color) || !Number.isFinite(opacity) || opacity < 0 || opacity > 1 ||
      fill.fillColorGradient || fill.fillImage || fill.fillColorRefId || fill.fillColorRefFile) return undefined;
  return { fontId, fontFamily, fontSize, fontWeight, fontStyle, lineHeight, letterSpacing, color, opacity, decoration };
}

// Public TextRange reads are explicit and bounded. Split only where the aggregate style is mixed.
export function readRichText(shape: Text, characters: string): RichText | undefined {
  const grow = shape.growType;
  // Penpot omits the property for the renderer's default top alignment.
  const verticalAlign = shape.verticalAlign ?? 'top';
  if (characters.length > 2048 || /[\r\t]/.test(characters) ||
      (grow !== 'fixed' && grow !== 'auto-width' && grow !== 'auto-height') ||
      (verticalAlign !== 'top' && verticalAlign !== 'center' && verticalAlign !== 'bottom')) return undefined;
  const paragraphs: RichText['paragraphs'] = [];
  let offset = 0;
  let reads = 0;
  for (const line of characters.split('\n')) {
    const start = offset;
    const end = start + line.length;
    offset = end + 1;
    const range = line ? shape.getRange(start, end) : undefined;
    const align = range?.align ?? shape.align;
    if (paragraphs.length === 128 || (align !== 'left' && align !== 'center' && align !== 'right' && align !== 'justify')) return undefined;
    const pending = line ? [{ start, end }] : [];
    const raw: RichRun[] = [];
    while (pending.length) {
      if (++reads > 512) return undefined;
      const part = pending.pop()!;
      const range = shape.getRange(part.start, part.end);
      if (range.characters !== characters.slice(part.start, part.end)) return undefined;
      const style = readStyle(range);
      if (style) {
        raw.push({ ...part, ...style });
        continue;
      }
      let middle = Math.floor((part.start + part.end) / 2);
      if (/[\uDC00-\uDFFF]/.test(characters.charAt(middle))) middle++;
      if (middle <= part.start || middle >= part.end) return undefined;
      pending.push({ start: middle, end: part.end }, { start: part.start, end: middle });
    }
    const runs: RichRun[] = [];
    let previousKey = '';
    for (const { start, end, ...style } of raw) {
      const key = JSON.stringify(style);
      if (key === previousKey) runs.at(-1)!.end = end;
      else { runs.push({ start, end, ...style }); previousKey = key; }
    }
    paragraphs.push({ start, end, align, runs });
  }
  return { grow, verticalAlign, paragraphs };
}

// Read only the numeric baseline positions from the documented per-shape SVG export.
// This is a restricted recognizer for the observed WebGL text output; never ship the SVG.
export function readSvgBaselines(data: Uint8Array, characters: string): number[] | undefined {
  if (data.length > limits.nativeChars || !/^[\x20-\x7e\n]*$/.test(characters) || data.some(byte => byte > 127)) return undefined;
  let svg = '';
  for (let offset = 0; offset < data.length; offset += 4096) svg += String.fromCharCode(...data.subarray(offset, offset + 4096));
  const lines: number[] = [];
  let content = '';
  for (const text of svg.matchAll(/<text\b([^<>]*)>([^<>]*)<\/text>/g)) {
    const attributes = text[1]!;
    const y = attributes.match(/\by="(-?\d+(?:\.\d+)?)"/)?.[1];
    const translate = attributes.match(/\btransform="translate\(-?\d+(?:\.\d+)?[ ,]+(-?\d+(?:\.\d+)?)\)"/)?.[1];
    if (y === undefined || (attributes.includes('transform=') && translate === undefined)) return undefined;
    const baseline = Number(y) + (translate === undefined ? 0 : Number(translate));
    const previous = lines.at(-1);
    if (!Number.isFinite(baseline) || (previous !== undefined && baseline < previous)) return undefined;
    if (baseline !== previous) lines.push(baseline);
    content += text[2]!.replace(/&(?:amp|lt|gt|quot|apos);/g, entity => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" }[entity]!));
  }
  return lines.length > 0 && lines.length <= 128 && content.replace(/\s/g, '') === characters.replace(/\s/g, '') ? lines : undefined;
}
