import { useSyncExternalStore } from 'react';
import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import styles from './navigation.module.css';
import { OverlayButton } from './overlays';
import type { OverlayControl } from './overlays';
import type { Motion } from './motion';

export type NavigationAction = { kind: 'internal'; href: string; preserveScroll?: boolean; animation?: Motion }
  | { kind: 'external'; href: string }
  | { kind: 'back' } | OverlayControl;

const landing = "/";
const change = 'tessera:navigation';
const depthKey = 'tesseraNavigationDepth';
const depth = () => typeof window.history.state?.[depthKey] === 'number' ? window.history.state[depthKey] as number : 0;
export type RouteMotion = { from: string; to: string; animation: Motion };
let requested: RouteMotion | undefined;
export const routeMotion = (path: string) => requested?.to === path ? requested : undefined;
export function completeRouteMotion(request: RouteMotion) { if (requested === request) requested = undefined; }
if (landing && (!window.history.state || typeof window.history.state[depthKey] !== 'number')) {
  window.history.replaceState({ ...window.history.state, [depthKey]: 0 }, '');
}
if (landing && window.location.pathname === '/' && landing !== '/') window.history.replaceState(window.history.state, '', landing);

function subscribe(update: () => void) {
  const onPop = () => { requested = undefined; update(); };
  window.addEventListener('popstate', onPop);
  window.addEventListener(change, update);
  return () => { window.removeEventListener('popstate', onPop); window.removeEventListener(change, update); };
}

const locationSnapshot = () => window.location.pathname + window.location.search + window.location.hash;
export function usePath() {
  return useSyncExternalStore(subscribe, locationSnapshot).split(/[?#]/, 1)[0]!;
}

export function navigate(href: string, preserveScroll?: boolean, animation?: Motion) {
  if (locationSnapshot() === href) return;
  const from = window.location.pathname; requested = animation && href !== from ? { from, to: href, animation } : undefined;
  window.history.pushState({ [depthKey]: depth() + 1 }, '', href);
  window.dispatchEvent(new Event(change));
  if (!preserveScroll) window.scrollTo(0, 0);
}

function follow(event: MouseEvent<HTMLAnchorElement>, action: Extract<NavigationAction, { kind: 'internal' }>) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate(action.href, action.preserveScroll, action.animation);
}

type Props = { as?: 'div' | 'p'; action?: NavigationAction; className?: string; style?: CSSProperties; children?: ReactNode; 'data-source-id'?: string };

export function NavigationTarget({ as: Element = 'div', action, children, className, ...props }: Props) {
  const steps = useSyncExternalStore(subscribe, depth);
  const classes = [styles.control, className].filter(Boolean).join(' ');
  if (action?.kind === 'overlay') return <OverlayButton {...props} className={classes} action={action}>{children}</OverlayButton>;
  if (action?.kind === 'internal') {
    return <a {...props} className={classes} href={action.href} onClick={event => follow(event, action)}>{children}</a>;
  }
  if (action?.kind === 'external') return <a {...props} className={classes} href={action.href} target="_blank" rel="noopener noreferrer">{children}</a>;
  if (action?.kind === 'back') return <button {...props} className={classes} type="button" disabled={!steps} onClick={() => window.history.back()}>{children}</button>;
  return <Element {...props} className={className}>{children}</Element>;
}
