import { z } from 'zod';
import { motionSchema } from './motion';

const key = z.string().min(1).max(320).regex(/^[a-zA-Z0-9_:.-]+$/);
export const overlayPosition = z.enum(['manual', 'center', 'top-left', 'top-right', 'top-center', 'bottom-left', 'bottom-right', 'bottom-center']);
const trigger = z.enum(['click', 'mouse-enter', 'mouse-leave', 'mouse-over']);
const point = z.strictObject({ x: z.number().min(-32768).max(32768), y: z.number().min(-32768).max(32768) });
const placement = {
  sourceId: key, trigger, destination: key, position: overlayPosition, manual: point.optional(), relativeTo: key.optional(),
  dim: z.boolean().optional(), outside: z.boolean().optional(), animation: motionSchema.optional(),
};
export const overlayActionSchema = z.discriminatedUnion('kind', [
  z.strictObject({ ...placement, kind: z.literal('open-overlay') }),
  z.strictObject({ ...placement, kind: z.literal('toggle-overlay') }),
  z.strictObject({ sourceId: key, trigger, kind: z.literal('close-overlay'), destination: key.optional(), animation: motionSchema.optional() }),
]);
export const overlayConfigurationSchema = z.strictObject({
  confirmBoardAnchors: z.boolean(),
  targets: z.array(z.strictObject({ boardId: key, name: z.string().trim().min(1).max(96), mode: z.enum(['modal', 'nonmodal']) })).min(1).max(15),
});
export type OverlayAction = z.infer<typeof overlayActionSchema>;
export type OverlayConfiguration = z.infer<typeof overlayConfigurationSchema>;

export function validateOverlayConfiguration(input: unknown, boards: readonly { id: string }[]) {
  const parsed = overlayConfigurationSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, issue: 'Enter an accessible name and choose modality for every designated overlay board.' };
  const ids = new Set(parsed.data.targets.map(target => target.boardId));
  if (ids.size !== parsed.data.targets.length || ids.size >= boards.length || [...ids].some(id => !boards.some(board => board.id === id))) {
    return { ok: false as const, issue: 'An overlay must be a unique selected board. Keep at least one separate page board.' };
  }
  return { ok: true as const, configuration: parsed.data };
}
