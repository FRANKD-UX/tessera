import type { Shape } from '@penpot/plugin-types';
import { boardId, safeExternalUrl, sourceId } from '@tessera/ir';
import type { Navigation } from '@tessera/ir';

type Scope = { fileId: string; pageId: string };
type Finding = (code: string, path: string, reason: string) => void;

export function readNavigation(shape: Shape, scopedId: string, scope: Scope, finding: Finding): Navigation[] {
  const interactions = shape.interactions ?? [];
  if (interactions.length > 12) {
    finding('NAVIGATION_LIMIT', 'interactions', 'This shape has too many authored interactions for the bounded capture.');
    return [];
  }
  return interactions.flatMap((item, index): Navigation[] => {
    const path = `interactions.${index}`;
    if (item.trigger !== 'click') {
      finding('TRIGGER_UNSUPPORTED', path, 'Only the public click trigger is emitted as an accessible navigation activation.');
      return [];
    }
    const action = item.action;
    if (action?.type === 'navigate-to') {
      const destination = action.destination?.id;
      if (!sourceId.safeParse(destination).success) {
        finding('NAV_TARGET_UNAVAILABLE', path, 'Penpot did not expose a usable authored destination board.');
        return [];
      }
      if (action.animation) finding('NAV_ANIMATION_DEFERRED', path, 'The authored destination can be preserved, but its animation is deferred.');
      return [{ sourceId: scopedId, kind: 'navigate', destination: boardId(scope, destination),
        preserveScroll: action.preserveScrollPosition ?? undefined }];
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
