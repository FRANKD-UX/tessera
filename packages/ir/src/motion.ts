import { z } from 'zod';

export const motionTime = z.number().int().min(0).max(60_000);
const timing = { duration: motionTime, easing: z.enum(['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out']) };
const direction = z.enum(['left', 'right', 'up', 'down']);
export const motionSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('dissolve'), ...timing }),
  z.strictObject({ type: z.literal('slide'), direction, way: z.enum(['in', 'out']), offsetEffect: z.boolean().optional(), ...timing }),
  z.strictObject({ type: z.literal('push'), direction, ...timing }),
]);
export type Motion = z.infer<typeof motionSchema>;
