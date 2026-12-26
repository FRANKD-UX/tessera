import type { Shape } from '@penpot/plugin-types';
import { boardId, motionSchema, motionTime, nodeId, overlayPosition, safeExternalUrl, sourceId } from '@tessera/ir';
import type { Navigation, OverlayAction } from '@tessera/ir';

type Scope = { fileId: string; pageId: string };
type Finding = (code: string, path: string, reason: string) => void;

function animationOf(value: unknown, path: string, finding: Finding) {
  if (value == null) return undefined;
  const parsed = motionSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  finding('ANIMATION_UNSUPPORTED', `${path}.animation`, 'The authored motion type or metadata is outside the validated timing and easing subset. The underlying action remains available.');
  return undefined;
}

export function readNavigation(shape: Shape, scopedId: string, scope: Scope, finding: Finding, overlays: OverlayAction[]): Navigation[] {
  const interactions = shape.interactions ?? [];
  if (interactions.length > 12) {
    finding('NAVIGATION_LIMIT', 'interactions', 'This shape has too many authored interactions for the bounded capture.');
    return [];
  }
  return interactions.flatMap((item, index): Navigation[] => {
    const path = `interactions.${index}`;
    const action = item.action;
    if (action?.type === 'open-overlay' || action?.type === 'toggle-overlay' || action?.type === 'close-overlay') {
      const trigger = item.trigger as string;
      if (trigger !== 'click' && trigger !== 'mouse-enter' && trigger !== 'mouse-leave' && trigger !== 'mouse-over') {
        finding('TRIGGER_UNSUPPORTED', path, 'This authored overlay trigger is outside the supported control and hover subset.');
        return [];
      }
      const target = action.destination?.id;
      const destination = typeof target === 'string' && sourceId.safeParse(target).success ? boardId(scope, target) : undefined;
      const animation = animationOf(action.animation, path, finding);
      if (action.type === 'close-overlay') {
        if (target != null && !destination) finding('OVERLAY_TARGET_UNAVAILABLE', path, 'The authored close target is unavailable.');
        else overlays.push({ kind: action.type, trigger, sourceId: scopedId, destination, animation });
        return [];
      }
      const position = overlayPosition.safeParse(action.position);
      if (!destination || !position.success) {
        finding('OVERLAY_TARGET_UNAVAILABLE', path, 'Penpot did not return a usable destination and placement for this action.');
        return [];
      }
      const point = action.manualPositionLocation;
      const manual = point && Number.isFinite(point.x) && Number.isFinite(point.y) && Math.abs(point.x) <= 32768 && Math.abs(point.y) <= 32768
        ? { x: point.x, y: point.y } : undefined;
      const anchor = action.relativeTo?.id;
      if (action.relativeTo && (typeof anchor !== 'string' || !sourceId.safeParse(anchor).success)) {
        finding('OVERLAY_ANCHOR_UNAVAILABLE', path, 'The public custom anchor could not be identified.'); return [];
      }
      overlays.push({ kind: action.type, trigger, sourceId: scopedId, destination, position: position.data, manual,
        relativeTo: anchor && sourceId.safeParse(anchor).success ? nodeId(scope, anchor) : undefined,
        dim: action.addBackgroundOverlay ?? undefined, outside: action.closeWhenClickOutside ?? undefined, animation });
      return [];
    }
    const delayed = item.trigger === 'after-delay' && shape.type === 'board' && action?.type === 'navigate-to';
    if (item.trigger !== 'click' && !delayed) {
      finding('TRIGGER_UNSUPPORTED', path, 'This action needs an authored click or a supported delayed board navigation.');
      return [];
    }
    if (action?.type === 'navigate-to') {
      const destination = action.destination?.id;
      if (!sourceId.safeParse(destination).success) {
        finding('NAV_TARGET_UNAVAILABLE', path, 'Penpot did not expose a usable authored destination board.');
        return [];
      }
      const delay = delayed ? motionTime.safeParse(item.delay) : undefined;
      if (delay && !delay.success) {
        finding('DELAY_UNSUPPORTED', `${path}.delay`, 'The delayed navigation has no usable authored delay in milliseconds.');
        return [];
      }
      return [{ sourceId: scopedId, kind: 'navigate', destination: boardId(scope, destination),
        preserveScroll: action.preserveScrollPosition ?? undefined, animation: animationOf(action.animation, path, finding), delay: delay?.data }];
    }
    if (action?.type === 'previous-screen') return [{ sourceId: scopedId, kind: 'back' }];
    if (action?.type === 'open-url') {
      const url = typeof action.url === 'string' && safeExternalUrl(action.url);
      if (url) return [{ sourceId: scopedId, kind: 'external', url }];
      finding('UNSAFE_EXTERNAL_URL', path, 'The authored external destination is not a safe credential-free HTTP(S) URL.');
      return [];
    }
    finding('ACTION_UNSUPPORTED', path, 'The authored action is outside the supported navigation subset.');
    return [];
  });
}
