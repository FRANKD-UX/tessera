export const motionRuntime = `export type Motion = (
  | { type: 'dissolve' }
  | { type: 'slide'; direction: Direction; way: 'in' | 'out'; offsetEffect?: boolean }
  | { type: 'push'; direction: Direction }
) & { duration: number; easing: 'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out' };
type Direction = 'left' | 'right' | 'up' | 'down';
type Track = { element: HTMLElement; frames: Keyframe[]; duration?: number; delay?: number };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const noop = () => {};

export function canAnimate(motion: Motion) {
  return motion.duration > 0 && !reduced.matches && typeof Element.prototype.animate === 'function';
}

function play(motion: Motion, tracks: Track[], complete: () => void) {
  if (!canAnimate(motion)) { complete(); return noop; }
  const players: Animation[] = [];
  let active = true;
  function cancel() {
    if (!active) return;
    active = false;
    reduced.removeEventListener('change', onPreference);
    for (const player of players) player.cancel();
  }
  function finish() {
    if (!active) return;
    cancel();
    complete();
  }
  function onPreference(event: MediaQueryListEvent) { if (event.matches) finish(); }
  try {
    for (const track of tracks) {
      const player = track.element.animate(track.frames, { duration: track.duration ?? motion.duration,
        delay: track.delay ?? 0, easing: motion.easing, fill: 'both' });
      players.push(player);
      // Register rejection handlers before constructing the next track, so a partial start can be canceled.
      void player.finished.catch(noop);
    }
  } catch {
    finish();
    return noop;
  }
  reduced.addEventListener('change', onPreference);
  void Promise.all(players.map(player => player.finished)).then(finish, finish);
  return cancel;
}

const directions = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 } };
const opposite = { left: 'right', right: 'left', up: 'down', down: 'up' } as const;
export function reverse(motion: Motion | undefined): Motion | undefined {
  return motion?.type === 'slide' ? { ...motion, direction: opposite[motion.direction] } : motion;
}
const translate = (x: number, y: number) => 'translate(' + x + 'px, ' + y + 'px)';

export function animateRoute(motion: Motion, incoming: HTMLElement, outgoing: HTMLElement, complete: () => void) {
  if (motion.type === 'dissolve') return play(motion, [
    { element: outgoing, frames: [{ opacity: 1 }, { opacity: 0 }, { opacity: 0 }], delay: motion.duration / 3, duration: 2 * motion.duration / 3 },
    { element: incoming, frames: [{ opacity: 0 }, { opacity: 1 }, { opacity: 1 }] },
  ], complete);
  const vector = directions[motion.direction];
  const a = incoming.getBoundingClientRect(), b = outgoing.getBoundingClientRect();
  const axis = vector.x ? 'width' : 'height';
  const wrapper = Math.max(a[axis], b[axis]);
  const first = { transform: translate(0, 0) };
  const displacement = (extent: number) => ({ transform: translate(vector.x * extent, vector.y * extent) });
  if (motion.type === 'push') return play(motion, [
    { element: incoming, frames: [displacement(-wrapper), first] },
    { element: outgoing, frames: [first, displacement(wrapper)] },
  ], complete);
  const entering = motion.way === 'in';
  const extent = (wrapper + (entering ? a[axis] : b[axis])) / 2;
  const primary = entering ? { element: incoming, frames: [displacement(-extent), first] }
    : { element: outgoing, frames: [first, displacement(extent)] };
  const secondary = entering
    ? { element: outgoing, frames: [{ ...first, opacity: 1 }, { ...displacement(extent * .2), opacity: 0 }] }
    : { element: incoming, frames: [{ ...displacement(-extent * .2), opacity: 0 }, { ...first, opacity: 1 }] };
  return play(motion, motion.offsetEffect ? [primary, secondary] : [primary], complete);
}

export function animateOverlay(motion: Motion, panel: HTMLElement, host: HTMLElement, opening: boolean, complete: () => void) {
  if (motion.type === 'push') { complete(); return noop; }
  if (motion.type === 'dissolve') {
    // The 2.20 viewer interpolates the literal number 100 here (not 100%).
    // Chrome clamps the painted opacity, so using 1 would visibly change the authored playback.
    return play(motion, [{ element: panel, frames: [{ opacity: opening ? 0 : 100 }, { opacity: opening ? 100 : 0 }] }], complete);
  }
  const bounds = panel.getBoundingClientRect(), area = host.getBoundingClientRect();
  const vector = directions[motion.direction];
  const goesPositive = (vector.x || vector.y) > 0 ? !opening : opening;
  const x = vector.x ? (goesPositive ? area.right - bounds.left : area.left - bounds.right) : 0;
  const y = vector.y ? (goesPositive ? area.bottom - bounds.top : area.top - bounds.bottom) : 0;
  const travel = { transform: translate(x, y) };
  const rest = { transform: translate(0, 0) };
  return play(motion, [{ element: panel, frames: opening ? [travel, rest] : [rest, travel] }], complete);
}
`;
