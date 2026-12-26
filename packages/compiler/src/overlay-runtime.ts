export function overlayRuntime(motion = false) {
  return `import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { overlayBoards } from './pages/overlay-boards';
import styles from './overlays.module.css';
${motion ? "import { animateOverlay, canAnimate, reverse } from './motion';\nimport type { Motion } from './motion';" : ''}

type Position = 'manual' | 'center' | 'top-left' | 'top-right' | 'top-center' | 'bottom-left' | 'bottom-right' | 'bottom-center';
type Placement = { destination: string; position: Position; manual?: { x: number; y: number }; dim?: boolean; outside?: boolean${motion ? '; animation?: Motion' : ''} };
type Command = { kind: 'open-overlay' | 'toggle-overlay'; placement: Placement } | { kind: 'close-overlay'; destination: string${motion ? '; animation?: Motion' : ''} };
export type OverlayControl = { kind: 'overlay'; click: Command; enter?: Command; leave?: Command };
type Entry = { placement: Placement; opener: HTMLButtonElement; parent?: string };

const OverlayContext = createContext<{ entries: Entry[]; apply: (command: Command, opener: HTMLButtonElement, hover?: boolean) => void } | null>(null);
const focusable = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';

function placementStyle(placement: Placement, width: number, height: number): CSSProperties {
  const left = placement.position === 'manual' ? (placement.manual?.x ?? 0) + 'px'
    : placement.position.endsWith('left') ? '0px' : placement.position.endsWith('right') ? '100%' : '50%';
  const x = placement.position === 'manual' || placement.position.endsWith('left') ? '0px'
    : placement.position.endsWith('right') ? 'var(--overlay-width)' : 'var(--overlay-width) / 2';
  const vertical = placement.position === 'manual' ? { top: placement.manual?.y ?? 0 }
    : placement.position.startsWith('top') ? { top: 0 } : placement.position.startsWith('bottom') ? { bottom: 0 }
      : { top: 'calc((100% - min(' + height + 'px, 100%)) / 2)' };
  const style: CSSProperties & { '--overlay-width': string } = {
    '--overlay-width': 'min(' + width + 'px, 100%)', inlineSize: 'var(--overlay-width)',
    left: 'clamp(0px, calc(' + left + ' - ' + x + '), calc(100% - var(--overlay-width)))', ...vertical,
  };
  return style;
}

export function OverlayScope({ children, width }: { children: ReactNode; width?: number }) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const current = useRef<Entry[]>([]);
  const restoration = useRef<HTMLButtonElement | null>(null);
  const panels = useRef(new Map<string, HTMLElement>());
  ${motion ? `const players = useRef(new Map<string, { cancel: () => void; closing: boolean }>()).current;
  const started = useRef(new WeakSet<Entry>()).current;
  function cancelPanel(destination: string) {
    players.get(destination)?.cancel();
    players.delete(destination);
  }
  useLayoutEffect(() => () => {
    for (const player of players.values()) player.cancel();
    players.clear();
  }, [players]);` : ''}
  const top = entries.at(-1);
  const modalIndex = entries.reduce((last, entry, index) => overlayBoards.get(entry.placement.destination)?.modal ? index : last, -1);
  const modal = entries[modalIndex];

  function update(next: Entry[]) { current.current = next; setEntries(next); }

  function dismiss(destination: string, restore: boolean) {
    const entries = current.current;
    const closed = entries.find(entry => entry.placement.destination === destination);
    if (!closed) return;
    const removed = new Set([destination]);
    const remaining = entries.filter(entry => {
      if (entry.parent && removed.has(entry.parent)) removed.add(entry.placement.destination);
      return !removed.has(entry.placement.destination);
    });
    ${motion ? 'for (const id of removed) cancelPanel(id);' : ''}
    if (restore) restoration.current = closed.opener;
    update(remaining);
  }

  ${motion ? `function close(destination: string, restore: boolean, animation?: Motion) {
    const panel = panels.current.get(destination);
    if (!animation || !host || !panel || !canAnimate(animation)) { dismiss(destination, restore); return; }
    if (players.get(destination)?.closing) return;
    cancelPanel(destination);
    const entry = { cancel: () => {}, closing: true };
    players.set(destination, entry);
    entry.cancel = animateOverlay(animation, panel, host, false, () => {
      if (players.get(destination) === entry) dismiss(destination, restore);
    });
  }

  useLayoutEffect(() => {
    if (!host) return;
    for (const entry of entries) {
      const { destination, animation } = entry.placement;
      const panel = panels.current.get(destination);
      if (!panel || !animation || started.has(entry) || players.get(destination)?.closing) continue;
      started.add(entry);
      const player = { cancel: () => {}, closing: false };
      players.set(destination, player);
      player.cancel = animateOverlay(animation, panel, host, true, () => {
        if (players.get(destination) === player) players.delete(destination);
      });
    }
  }, [entries, host, players, started]);` : ''}

  function apply(command: Command, opener: HTMLButtonElement, hover = false) {
    const destination = command.kind === 'close-overlay' ? command.destination : command.placement.destination;
    if (command.kind === 'close-overlay') { ${motion ? 'close(destination, !hover, command.animation)' : 'dismiss(destination, !hover)'}; return; }
    if (current.current.some(entry => entry.placement.destination === destination)) {
      if (command.kind === 'toggle-overlay') ${motion ? 'close(destination, true, reverse(command.placement.animation))' : 'dismiss(destination, true)'};
      return;
    }
    if (!overlayBoards.has(destination)) return;
    const parent = opener.closest<HTMLElement>('[data-overlay-board]')?.dataset.overlayBoard;
    update([...current.current, { placement: command.placement, opener, parent }]);
  }

  useLayoutEffect(() => {
    if (!host || !modal) return;
    const changed: HTMLElement[] = [];
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    const previousGutter = root.style.scrollbarGutter;
    if (root.clientWidth < window.innerWidth) root.style.scrollbarGutter = 'stable';
    root.style.overflow = 'hidden';
    for (let child: HTMLElement | null = host.parentElement; child?.parentElement && child.parentElement !== document.body; child = child.parentElement) {
      for (const sibling of child.parentElement.children) {
        if (sibling !== child && sibling instanceof HTMLElement && !sibling.inert) { sibling.inert = true; changed.push(sibling); }
      }
    }
    return () => {
      for (const element of changed) element.inert = false;
      root.style.overflow = previousOverflow;
      root.style.scrollbarGutter = previousGutter;
    };
  }, [host, modal]);

  useLayoutEffect(() => {
    const panel = modal && panels.current.get(modal.placement.destination);
    const restore = restoration.current;
    restoration.current = null;
    if (restore?.isConnected && !restore.closest('[inert]')) {
      restore.focus({ preventScroll: true });
      restore.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    else if (panel && !panel.contains(document.activeElement)) {
      panel.focus({ preventScroll: true });
      panel.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [entries, modal]);

  useLayoutEffect(() => {
    if (!top) return;
    const panel = modal && panels.current.get(modal.placement.destination);
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape') { event.preventDefault(); dismiss(top!.placement.destination, true); }
      if (event.key !== 'Tab' || !panel) return;
      const tabbable = [...panel.querySelectorAll<HTMLElement>(focusable)].filter(element => element.getClientRects().length && !element.closest('[inert]'));
      const first = tabbable[0];
      const last = tabbable.at(-1);
      if (!first) { event.preventDefault(); panel.focus({ preventScroll: true }); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel) || !panel.contains(document.activeElement)) {
        event.preventDefault(); (event.shiftKey ? last! : first).focus({ preventScroll: true });
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus({ preventScroll: true });
      }
    }
    function onFocus(event: FocusEvent) {
      if (panel && event.target instanceof Node && !panel.contains(event.target)) panel.focus({ preventScroll: true });
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('focusin', onFocus);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('focusin', onFocus);
    };
  }, [top, modal]);

  return <OverlayContext.Provider value={{ entries, apply }}><div className={styles.scope} style={{ maxWidth: width }}>
    <div className={styles.document} inert={modalIndex >= 0 || undefined}>{children}</div>
    <div className={styles.host} ${motion ? 'data-motion-host="true" ' : ''}ref={setHost} />
    {host && createPortal(entries.map((entry, index) => {
      const { placement } = entry;
      const board = overlayBoards.get(placement.destination)!;
      const topmost = index === entries.length - 1;
      return <div key={placement.destination} className={styles.entry} style={{ zIndex: index + 1 }} inert={index < modalIndex || undefined}>
        {(placement.dim || board.modal || placement.outside) && <div aria-hidden="true" data-overlay-backdrop="true"
          className={placement.dim ? styles.dim : styles.block}
          onPointerDown={event => { if (board.modal) event.preventDefault(); }}
          onClick={topmost && placement.outside ? () => ${motion
            ? `close(placement.destination, true, reverse(placement.animation))`
            : 'dismiss(placement.destination, true)'} : undefined} />}
        <div id={placement.destination} role="dialog" aria-modal={board.modal && topmost || undefined} aria-label={board.name}
          tabIndex={-1} data-overlay-board={placement.destination} className={styles.panel} style={placementStyle(placement, board.width, board.height)}
          ref={element => { if (element) panels.current.set(placement.destination, element); else panels.current.delete(placement.destination); }}>
          <board.Canvas />
        </div>
      </div>;
    }), host)}
  </div></OverlayContext.Provider>;
}

type ButtonProps = { action: OverlayControl; className?: string; style?: CSSProperties; children?: ReactNode; 'data-source-id'?: string };

export function OverlayButton({ action, ...props }: ButtonProps) {
  const context = useContext(OverlayContext);
  const target = action.click.kind === 'close-overlay' ? undefined : action.click.placement.destination;
  const opens = target !== undefined;
  const expanded = context?.entries.some(entry => entry.placement.destination === target) ?? false;
  return <button {...props} type="button" aria-haspopup={opens ? 'dialog' : undefined}
    aria-expanded={opens ? expanded : undefined} aria-controls={expanded ? target : undefined}
    onClick={event => context?.apply(action.click, event.currentTarget)}
    onPointerEnter={event => { if (action.enter && event.pointerType === 'mouse') context?.apply(action.enter, event.currentTarget, true); }}
    onPointerLeave={event => { if (action.leave && event.pointerType === 'mouse') context?.apply(action.leave, event.currentTarget, true); }} />;
}
`;
}

export const overlayCss = `.scope { position: relative; isolation: isolate; }
.document { position: relative; z-index: 0; }
.host, .entry { position: absolute; inset: 0; pointer-events: none; }
.host { z-index: 1; }
.host[data-motion-host] { overflow: clip; }
.dim, .block { position: absolute; inset: 0; pointer-events: auto; }
.dim { background: rgb(0 0 0 / 20%); }
.panel { position: absolute; max-block-size: 100%; overflow: auto; pointer-events: auto; }
.panel:focus { outline: none; }
`;
