import type { DesignIR } from '@tessera/ir';
import { stringLiteral } from './style-values';

export type LinkAction = { kind: 'internal'; href: string; preserveScroll?: boolean } | { kind: 'external'; href: string } | { kind: 'back' };
export type Finding = (id: string, code: string, path: string, reason: string, resolution: string) => void;

export function resolveLinks(ir: DesignIR, finding: Finding) {
  const links = new Map<string, LinkAction>();
  const byBoard = new Map(ir.routes?.pages.flatMap(page => page.viewports.map(view => [view.boardId, page.path] as const)) ?? []);
  const byNode = new Map(ir.nodes.map(node => [node.id, node]));
  const grouped = new Map<string, DesignIR['interactions']>();
  for (const item of ir.interactions) {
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
      links.set(id, { kind: 'internal', href, preserveScroll: action.preserveScroll });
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

export function navigationRuntime(landing: string | undefined, overlays = false) {
  return `import { useSyncExternalStore } from 'react';
import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import styles from './navigation.module.css';
${overlays ? "import { OverlayButton } from './overlays';\nimport type { OverlayControl } from './overlays';" : ''}

export type NavigationAction = { kind: 'internal'; href: string; preserveScroll?: boolean }
  | { kind: 'external'; href: string }
  | { kind: 'back' }${overlays ? ' | OverlayControl' : ''};

const landing = ${landing ? stringLiteral(landing) : 'undefined'};
const change = 'tessera:navigation';
const depthKey = 'tesseraNavigationDepth';
const depth = () => typeof window.history.state?.[depthKey] === 'number' ? window.history.state[depthKey] as number : 0;
if (landing && (!window.history.state || typeof window.history.state[depthKey] !== 'number')) {
  window.history.replaceState({ ...window.history.state, [depthKey]: 0 }, '');
}
if (landing && window.location.pathname === '/' && landing !== '/') window.history.replaceState(window.history.state, '', landing);

function subscribe(update: () => void) {
  window.addEventListener('popstate', update);
  window.addEventListener(change, update);
  return () => { window.removeEventListener('popstate', update); window.removeEventListener(change, update); };
}

const locationSnapshot = () => window.location.pathname + window.location.search + window.location.hash;
export function usePath() {
  return useSyncExternalStore(subscribe, locationSnapshot).split(/[?#]/, 1)[0]!;
}

function follow(event: MouseEvent<HTMLAnchorElement>, href: string, preserveScroll?: boolean) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (locationSnapshot() === href) return;
  window.history.pushState({ [depthKey]: depth() + 1 }, '', href);
  window.dispatchEvent(new Event(change));
  if (!preserveScroll) window.scrollTo(0, 0);
}

type Props = { as?: 'div' | 'p'; action?: NavigationAction; className?: string; style?: CSSProperties; children?: ReactNode; 'data-source-id'?: string };

export function NavigationTarget({ as: Element = 'div', action, children, className, ...props }: Props) {
  const steps = useSyncExternalStore(subscribe, depth);
  const classes = [styles.control, className].filter(Boolean).join(' ');
  ${overlays ? "if (action?.kind === 'overlay') return <OverlayButton {...props} className={classes} action={action}>{children}</OverlayButton>;" : ''}
  if (action?.kind === 'internal') {
    return <a {...props} className={classes} href={action.href} onClick={event => follow(event, action.href, action.preserveScroll)}>{children}</a>;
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
