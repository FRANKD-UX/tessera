import type { DesignIR, Motion } from '@tessera/ir';
import { stringLiteral } from './style-values';

type Internal = { kind: 'internal'; href: string; preserveScroll?: boolean; animation?: Motion };
export type LinkAction = Internal | { kind: 'external'; href: string } | { kind: 'back' };
export type Finding = (id: string, code: string, path: string, reason: string, resolution: string) => void;

export function resolveLinks(ir: DesignIR, finding: Finding) {
  const links = new Map<string, LinkAction>();
  const byBoard = new Map(ir.routes?.pages.flatMap(page => page.viewports.map(view => [view.boardId, page.path] as const)) ?? []);
  const byNode = new Map(ir.nodes.map(node => [node.id, node]));
  const grouped = new Map<string, DesignIR['interactions']>();
  for (const item of ir.interactions) {
    if (item.kind === 'navigate' && item.delay !== undefined) continue;
    const list = grouped.get(item.sourceId) ?? [];
    list.push(item);
    grouped.set(item.sourceId, list);
  }
  const warn = (id: string, code: string, reason: string) => finding(id, code, 'interactions', reason,
    'Review the authored action and explicit page mapping. The layer remains visible without an invented link.');
  for (const [id, actions] of grouped) {
    if (!ir.routes) { warn(id, 'NAVIGATION_NOT_CONFIGURED', 'Navigation is captured; no routed-page configuration was supplied.'); continue; }
    if (actions.length !== 1) { warn(id, 'NAVIGATION_AMBIGUOUS', 'More than one authored click action is attached to this layer.'); continue; }
    if (!byNode.get(id)?.parent) { warn(id, 'NAVIGATION_ROOT_UNSUPPORTED', 'Whole-viewport click actions are not exposed as links.'); continue; }
    const action = actions[0]!;
    if (action.kind === 'navigate') {
      const href = byBoard.get(action.destination);
      if (!href) { warn(id, 'NAV_TARGET_NOT_MAPPED', 'The authored destination is outside the explicitly mapped pages.'); continue; }
      links.set(id, { kind: 'internal', href, preserveScroll: action.preserveScroll, animation: action.animation });
    } else links.set(id, action.kind === 'back' ? { kind: 'back' } : { kind: 'external', href: action.url });
  }
  const parentLinks = new Set<string>();
  for (const id of links.keys()) {
    let parent = byNode.get(id)?.parent;
    while (parent) {
      if (links.has(parent)) parentLinks.add(parent);
      parent = byNode.get(parent)?.parent;
    }
  }
  for (const id of parentLinks) {
    links.delete(id);
    warn(id, 'NAVIGATION_NESTING', 'A nested action is more specific; the enclosing action is not emitted as a nested interactive element.');
  }
  return links;
}

export function resolveDelays(ir: DesignIR, report: Finding) {
  const delayed = ir.interactions.filter(item => item.kind === 'navigate' && item.delay !== undefined);
  const routes = new Map(ir.routes?.pages.flatMap(page => page.viewports.map(view => [view.boardId, page.path] as const)));
  const targets = new Map<string, Internal & { delay: number }>();
  for (const action of delayed) {
    if (action.kind !== 'navigate' || action.delay === undefined) continue;
    const source = ir.boards.find(board => board.root === action.sourceId);
    const origin = source && routes.get(source.id);
    const href = routes.get(action.destination);
    if (!source || !origin || !href || origin === href || delayed.filter(item => item.sourceId === action.sourceId).length !== 1) {
      report(action.sourceId, 'DELAY_ROUTE_UNQUALIFIED', 'interactions.delay', 'The timer does not identify one different mapped route from the active root.',
        'Use one delayed navigation on the selected route board with a different mapped destination.');
      continue;
    }
    targets.set(source.id, { kind: 'internal', href, delay: action.delay, preserveScroll: action.preserveScroll, animation: action.animation });
  }
  return targets;
}

export function navigationRuntime(landing: string | undefined, overlays = false, motion = false) {
  return `import { useSyncExternalStore } from 'react';
import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import styles from './navigation.module.css';
${overlays ? "import { OverlayButton } from './overlays';\nimport type { OverlayControl } from './overlays';" : ''}
${motion ? "import type { Motion } from './motion';" : ''}

export type NavigationAction = { kind: 'internal'; href: string; preserveScroll?: boolean${motion ? '; animation?: Motion' : ''} }
  | { kind: 'external'; href: string }
  | { kind: 'back' }${overlays ? ' | OverlayControl' : ''};

const landing = ${landing ? stringLiteral(landing) : 'undefined'};
const change = 'tessera:navigation';
const depthKey = 'tesseraNavigationDepth';
const depth = () => typeof window.history.state?.[depthKey] === 'number' ? window.history.state[depthKey] as number : 0;
${motion ? `export type RouteMotion = { from: string; to: string; animation: Motion };
let requested: RouteMotion | undefined;
export const routeMotion = (path: string) => requested?.to === path ? requested : undefined;
export function completeRouteMotion(request: RouteMotion) { if (requested === request) requested = undefined; }` : ''}
if (landing && (!window.history.state || typeof window.history.state[depthKey] !== 'number')) {
  window.history.replaceState({ ...window.history.state, [depthKey]: 0 }, '');
}
if (landing && window.location.pathname === '/' && landing !== '/') window.history.replaceState(window.history.state, '', landing);

function subscribe(update: () => void) {
  ${motion ? "const onPop = () => { requested = undefined; update(); };" : 'const onPop = update;'}
  window.addEventListener('popstate', onPop);
  window.addEventListener(change, update);
  return () => { window.removeEventListener('popstate', onPop); window.removeEventListener(change, update); };
}

const locationSnapshot = () => window.location.pathname + window.location.search + window.location.hash;
export function usePath() {
  return useSyncExternalStore(subscribe, locationSnapshot).split(/[?#]/, 1)[0]!;
}

${motion ? 'export ' : ''}function navigate(href: string, preserveScroll?: boolean${motion ? ', animation?: Motion' : ''}) {
  if (locationSnapshot() === href) return;
  ${motion ? 'const from = window.location.pathname; requested = animation && href !== from ? { from, to: href, animation } : undefined;' : ''}
  window.history.pushState({ [depthKey]: depth() + 1 }, '', href);
  window.dispatchEvent(new Event(change));
  if (!preserveScroll) window.scrollTo(0, 0);
}

function follow(event: MouseEvent<HTMLAnchorElement>, action: Extract<NavigationAction, { kind: 'internal' }>) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate(action.href, action.preserveScroll${motion ? ', action.animation' : ''});
}

type Props = { as?: 'div' | 'p'; action?: NavigationAction; className?: string; style?: CSSProperties; children?: ReactNode; 'data-source-id'?: string };

export function NavigationTarget({ as: Element = 'div', action, children, className, ...props }: Props) {
  const steps = useSyncExternalStore(subscribe, depth);
  const classes = [styles.control, className].filter(Boolean).join(' ');
  ${overlays ? "if (action?.kind === 'overlay') return <OverlayButton {...props} className={classes} action={action}>{children}</OverlayButton>;" : ''}
  if (action?.kind === 'internal') {
    return <a {...props} className={classes} href={action.href} onClick={event => follow(event, action)}>{children}</a>;
  }
  if (action?.kind === 'external') return <a {...props} className={classes} href={action.href} target="_blank" rel="noopener noreferrer">{children}</a>;
  if (action?.kind === 'back') return <button {...props} className={classes} type="button" disabled={!steps} onClick={() => window.history.back()}>{children}</button>;
  return <Element {...props} className={className}>{children}</Element>;
}
`;
}

export const navigationCss = `:where(.control) {
  appearance: none;
  display: block;
  border: 0;
  padding: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: inherit;
  text-decoration: none;
  cursor: pointer;
}

.control:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
`;
