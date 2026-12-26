import { describe, expect, it, vi } from 'vitest';
import { motionSchema } from '@tessera/ir';
import type { DesignIR, Motion } from '@tessera/ir';
import { resolveDelays, resolveLinks } from './navigation';

describe('authored motion', () => {
  const slide = { type: 'slide', duration: 630, easing: 'ease-in', direction: 'up', way: 'out', offsetEffect: false } as const;
  it('round-trips the exact direction, duration, named easing and explicit offset', () => {
    expect(motionSchema.parse(slide)).toEqual(slide);
    for (const patch of [{ type: 'spring' }, { duration: -1 }, { easing: undefined }, { direction: 'diagonal' }]) {
      expect(motionSchema.safeParse({ ...slide, ...patch }).success).toBe(false);
    }
  });

  it('scopes a delayed route to its root, outside the clickable link registry', () => {
    const motion: Motion = { type: 'dissolve', duration: 500, easing: 'linear' };
    const ir = {
      routes: { landing: '/', pages: [
        { path: '/', viewports: [{ boardId: 'board:studio' }] },
        { path: '/concept', viewports: [{ boardId: 'board:concept' }] },
      ] },
      boards: [{ id: 'board:studio', root: 'node:studio' }, { id: 'board:concept', root: 'node:concept' }],
      nodes: [{ id: 'node:studio' }, { id: 'node:concept' }],
      interactions: [{ sourceId: 'node:studio', kind: 'navigate', delay: 800, destination: 'board:concept', animation: motion }],
    } as unknown as DesignIR;
    const report = vi.fn();
    expect(resolveLinks(ir, report).size).toBe(0);
    expect(resolveDelays(ir, report).get('board:studio')).toMatchObject({ delay: 800, href: '/concept', animation: motion });
    expect(report).not.toHaveBeenCalled();
    ir.interactions.push(ir.interactions[0]!);
    expect(resolveDelays(ir, report).size).toBe(0);
    expect(report).toHaveBeenCalledWith('node:studio', 'DELAY_ROUTE_UNQUALIFIED', 'interactions.delay', expect.any(String), expect.any(String));
  });
});
