import type { Shape } from '@penpot/plugin-types';
import { blendSchema, shadowSchema, strokeSchema } from '@tessera/ir';
import type { Node } from '@tessera/ir';

type Finding = (code: string, path: string, reason: string) => string;

export function readEffects(shape: Shape, report: Finding): Partial<Node['paint']> {
  const value = <T>(value: T) => ({ state: 'value' as const, value });
  const unsupported = (code: string, path: string, reason: string) =>
    ({ state: 'unsupported' as const, diagnosticId: report(code, path, reason) });
  const strokes = shape.strokes ?? [];
  const shadows = shape.shadows ?? [];
  const visibleStrokes = strokes.flatMap<NonNullable<Node['paint']['strokes']>[number]>((stroke, index) => {
    if (stroke.strokeStyle === 'none' || stroke.strokeWidth === 0 && stroke.strokeWidthType !== 'multiple') return [];
    const path = `paint.strokes.${index}`;
    if (stroke.strokeColorRefFile || stroke.strokeColorRefId) {
      report('COLOR_LINK', `${path}.link`, 'Linked stroke identity is not captured.');
    }
    const parsed = strokeSchema.safeParse({ color: stroke.strokeColor, opacity: stroke.strokeOpacity ?? 1,
      width: stroke.strokeWidth, alignment: stroke.strokeAlignment });
    if (stroke.strokeStyle !== 'solid' || stroke.strokeWidthType === 'multiple' || stroke.strokeColorGradient ||
        stroke.strokeImage || stroke.strokeCapStart || stroke.strokeCapEnd || !parsed.success) {
      return [unsupported('STROKE_UNSUPPORTED', path, 'Only uniform solid strokes with basic alignment are captured.')];
    }
    return [value(parsed.data)];
  });
  const visibleShadows = shadows.flatMap<NonNullable<Node['paint']['shadows']>[number]>((shadow, index) => {
    if (shadow.hidden) return [];
    const path = `paint.shadows.${index}`;
    if (shadow.color?.id || shadow.color?.fileId) report('COLOR_LINK', `${path}.link`, 'Linked shadow color identity is not captured.');
    const parsed = shadowSchema.safeParse({ style: shadow.style, offsetX: shadow.offsetX, offsetY: shadow.offsetY,
      blur: shadow.blur, spread: shadow.spread, color: shadow.color?.color, opacity: shadow.color?.opacity });
    return parsed.success ? [value(parsed.data)] : [unsupported('SHADOW_UNSUPPORTED', path, 'This shadow has unsupported values.')];
  });
  function readBlur(blur: Shape['blur'], path: string) {
    if (!blur || blur.hidden || blur.value === 0) return undefined;
    return typeof blur.value === 'number' && blur.value > 0 && blur.value <= 4096 ? value(blur.value)
      : unsupported('BLUR_UNSUPPORTED', path, 'The public blur radius is unavailable or outside the capture range.');
  }
  const mode = shape.blendMode;
  const blend = mode && mode !== 'normal' ? blendSchema.safeParse(mode) : undefined;
  return {
    strokes: visibleStrokes.length ? visibleStrokes : undefined,
    shadows: visibleShadows.length ? visibleShadows : undefined,
    blur: readBlur(shape.blur, 'paint.blur'),
    backgroundBlur: readBlur(shape.backgroundBlur, 'paint.backgroundBlur'),
    blend: blend?.success ? value(blend.data) : blend ? unsupported('BLEND_UNSUPPORTED', 'paint.blend', 'This blend mode has no qualified CSS equivalent.') : undefined,
    mask: shape.type === 'group' && shape.isMask() ? value(true as const) : undefined,
  };
}
