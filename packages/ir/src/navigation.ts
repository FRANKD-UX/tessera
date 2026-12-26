import { z } from 'zod';
import { responsiveSchema, validateResponsiveMapping } from './responsive';
import { motionSchema, motionTime } from './motion';

const key = z.string().min(1).max(320).regex(/^[a-zA-Z0-9_:.-]+$/);
const path = z.string().max(160).regex(/^\/$|^\/[a-z0-9]+(?:[-/][a-z0-9]+)*$/);
export function safeExternalUrl(value: string) {
  if (value.length > 2048 || /[\s\u0000-\u001f\u007f\\]/.test(value)) return undefined;
  // Penpot's plugin sandbox does not expose the browser URL constructor. Validate a bounded
  // absolute HTTP(S) authority directly so the same rules work in host, UI and compiler.
  const match = /^(https?):\/\/([^/?#]+)([/?#].*)?$/i.exec(value);
  if (!match) return undefined;
  const authority = /^([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?::([0-9]{1,5}))?$/i.exec(match[2]!);
  if (!authority || authority[2] && (Number(authority[2]) < 1 || Number(authority[2]) > 65535)) return undefined;
  const tail = match[3] ?? '';
  return `${match[1]!.toLowerCase()}://${match[2]!.toLowerCase()}${tail.startsWith('/') ? tail : `/${tail}`}`;
}
export const navigationSchema = z.discriminatedUnion('kind', [
  z.strictObject({ sourceId: key, kind: z.literal('navigate'), destination: key, preserveScroll: z.boolean().optional(),
    animation: motionSchema.optional(), delay: motionTime.optional() }),
  z.strictObject({ sourceId: key, kind: z.literal('back') }),
  z.strictObject({ sourceId: key, kind: z.literal('external'), url: z.string().refine(url => safeExternalUrl(url) === url) }),
]);
export const prototypeFlowSchema = z.strictObject({ name: z.string().max(256), startingBoard: key });
export const routesSchema = z.strictObject({ landing: path, pages: z.array(z.strictObject({
  name: z.string().trim().min(1).max(96), path, viewports: responsiveSchema,
})).min(2).max(5) });
export type Navigation = z.infer<typeof navigationSchema>;
export type RouteConfiguration = z.infer<typeof routesSchema>;
export type PrototypeFlow = z.infer<typeof prototypeFlowSchema>;

type Sources = Parameters<typeof validateResponsiveMapping>[1];
export function validateRoutes(input: unknown, sources: Sources): { ok: true; routes: RouteConfiguration } | { ok: false; issue: string } {
  const decoded = routesSchema.safeParse(input);
  if (!decoded.success) return { ok: false, issue: 'Enter page names and safe paths like /work or /destinations/alpine, choose a landing page and complete its board mapping.' };
  const routes = decoded.data;
  const paths = new Set(routes.pages.map(page => page.path));
  if (paths.size !== routes.pages.length) return { ok: false, issue: 'Every logical page needs a different URL path.' };
  if (!paths.has(routes.landing) || paths.has('/') && routes.landing !== '/') {
    return { ok: false, issue: 'Choose an existing landing page. If a page uses /, it must be the landing page.' };
  }
  const boardIds = routes.pages.flatMap(page => page.viewports.map(item => item.boardId));
  const mapped = new Set(boardIds);
  if (mapped.size !== boardIds.length) return { ok: false, issue: 'Every captured board may belong to only one page and viewport.' };
  if (sources.boards.length !== boardIds.length || sources.boards.some(board => !mapped.has(board.id))) {
    return { ok: false, issue: 'Map every selected board, and only selected boards, to a page and viewport.' };
  }
  for (const page of routes.pages) {
    const assigned = new Set(page.viewports.map(item => item.boardId));
    const checked = validateResponsiveMapping(page.viewports, { boards: sources.boards.filter(board => assigned.has(board.id)), nodes: sources.nodes });
    if (!checked.ok) return { ok: false, issue: `${page.path}: ${checked.issue}` };
  }
  return { ok: true, routes };
}
