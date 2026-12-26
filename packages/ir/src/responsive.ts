import { z } from 'zod';

export const responsiveRoles = ['mobile', 'tablet', 'desktop'] as const;
export type ResponsiveRole = typeof responsiveRoles[number];
const range = z.strictObject({ role: z.enum(responsiveRoles), boardId: z.string().min(1).max(320).regex(/^[a-zA-Z0-9_:.-]+$/),
  minWidth: z.number().int().min(0).max(16_384) });
export const responsiveSchema = z.array(range).length(3);
export type ResponsiveMapping = z.infer<typeof responsiveSchema>;

type Sources = { boards: readonly { id: string; root: string; width: number }[]; nodes: readonly { id: string; flow?: unknown }[] };
export type ValidatedMapping = { ok: true; mapping: ResponsiveMapping } | { ok: false; issue: string };

export function validateResponsiveMapping(input: unknown, sources: Sources): ValidatedMapping {
  const parsed = responsiveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, issue: 'Choose Mobile, Tablet and Desktop boards and enter integer breakpoint widths.' };
  const mapping = parsed.data;
  if (mapping.some((range, index) => range.role !== responsiveRoles[index])) {
    return { ok: false, issue: 'Map exactly one Mobile, Tablet and Desktop range in that order.' };
  }
  if (mapping[0]!.minWidth !== 0 || mapping.some((item, index) => index > 0 && item.minWidth <= mapping[index - 1]!.minWidth)) {
    return { ok: false, issue: 'Mobile starts at 0 px; Tablet and Desktop must have positive breakpoints in increasing order.' };
  }
  if (new Set(mapping.map(item => item.boardId)).size !== 3) return { ok: false, issue: 'Choose a different captured board for each viewport range.' };
  const boards = new Map(sources.boards.map(board => [board.id, board]));
  if (sources.boards.length !== 3 || mapping.some(item => !boards.has(item.boardId))) {
    return { ok: false, issue: 'The mapping must cover exactly the three boards in this capture.' };
  }
  const nodes = new Map(sources.nodes.map(node => [node.id, node]));
  for (const [index, item] of mapping.entries()) {
    const board = boards.get(item.boardId)!;
    if (!nodes.get(board.root)?.flow) return { ok: false, issue: `The ${item.role} viewport needs an authored Flexbox or Grid root.` };
    // Penpot's public measurements can lie a few floating-point ulps from exact authored pixels.
    const width = Math.round(board.width * 1000) / 1000;
    if (width < item.minWidth || mapping[index + 1] && width >= mapping[index + 1]!.minWidth) {
      return { ok: false, issue: `The captured ${item.role} width must lie inside its assigned viewport range.` };
    }
  }
  return { ok: true, mapping };
}
