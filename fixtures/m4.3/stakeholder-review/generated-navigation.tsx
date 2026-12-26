import { useSyncExternalStore } from 'react';
import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import styles from './navigation.module.css';

export type NavigationAction = { kind: 'internal'; href: string; preserveScroll?: boolean }
  | { kind: 'external'; href: string }
  | { kind: 'back' };

const landing = "/";
const change = 'tessera:navigation';
const depthKey = 'tesseraNavigationDepth';
const depth = () => typeof window.history.state?.[depthKey] === 'number' ? window.history.state[depthKey] as number : 0;
if (!window.history.state || typeof window.history.state[depthKey] !== 'number') {
  window.history.replaceState({ ...window.history.state, [depthKey]: 0 }, '');
}
if (window.location.pathname === '/' && landing !== '/') window.history.replaceState(window.history.state, '', landing);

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
  if (action?.kind === 'internal') {
    return <a {...props} className={classes} href={action.href} onClick={event => follow(event, action.href, action.preserveScroll)}>{children}</a>;
  }
  if (action?.kind === 'external') return <a {...props} className={classes} href={action.href} target="_blank" rel="noopener noreferrer">{children}</a>;
  if (action?.kind === 'back') return <button {...props} className={classes} type="button" disabled={!steps} onClick={() => window.history.back()}>{children}</button>;
  return <Element {...props} className={className}>{children}</Element>;
}
