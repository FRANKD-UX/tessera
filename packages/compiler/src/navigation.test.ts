import { describe, expect, it, vi } from 'vitest';
import { safeExternalUrl, validateRoutes } from '@tessera/ir';
import type { DesignIR, RouteConfiguration } from '@tessera/ir';
import { resolveLinks } from './navigation';

const docs = ['/start', '/places'];
function inputs() {
  const boards = docs.flatMap((_, page) => [390, 768, 1440].map((width, viewport) => ({ id: `board:${page}:${viewport}`, root: `root:${page}:${viewport}`, width })));
  const sources = { boards, nodes: boards.map(board => ({ id: board.root, flow: {} })) };
  const routes: RouteConfiguration = { landing: '/start', pages: docs.map((path, page) => ({ path, name: `Page ${page}`, viewports: [
    { role: 'mobile', boardId: `board:${page}:0`, minWidth: 0 }, { role: 'tablet', boardId: `board:${page}:1`, minWidth: 768 },
    { role: 'desktop', boardId: `board:${page}:2`, minWidth: 1200 },
  ] })) };
  return { routes, sources };
}

describe('routed navigation', () => {
  it('validates exact safe paths and complete non-overlapping role assignments', () => {
    const { routes, sources } = inputs();
    expect(validateRoutes(routes, sources).ok).toBe(true);
    expect(validateRoutes({ ...routes, pages: [routes.pages[0], { ...routes.pages[1], path: '//other.test' }] }, sources).ok).toBe(false);
    expect(validateRoutes({ ...routes, pages: [routes.pages[0], { ...routes.pages[1], path: '/start' }] }, sources).ok).toBe(false);
    expect(validateRoutes({ ...routes, pages: [routes.pages[0], { ...routes.pages[1], viewports: routes.pages[0]!.viewports }] }, sources).ok).toBe(false);
    expect(safeExternalUrl('https://example.com')).toBe('https://example.com/');
    for (const url of ['javascript:alert(1)', '//other.test', 'https://user:password@other.test', 'https://example.com/\n']) {
      expect(safeExternalUrl(url)).toBeUndefined();
    }
  });

  it('resolves an authored alternate board to its logical route and diagnoses missing targets', () => {
    const { routes } = inputs();
    const ir = { routes, nodes: [{ id: 'node:a', parent: 'root' }, { id: 'node:b', parent: 'root' }], interactions: [
      { kind: 'navigate', sourceId: 'node:a', destination: 'board:1:2' },
      { kind: 'navigate', sourceId: 'node:b', destination: 'board:unselected' },
    ] } as DesignIR;
    const finding = vi.fn();
    const links = resolveLinks(ir, finding);
    expect(links.get('node:a')).toMatchObject({ kind: 'internal', href: '/places' });
    expect(links.has('node:b')).toBe(false);
    expect(finding).toHaveBeenCalledWith('node:b', 'NAV_TARGET_NOT_MAPPED', 'interactions', expect.any(String), expect.any(String));
  });
});
