import type { DesignIR, Motion, OverlayAction } from '@tessera/ir';
import type { Finding, LinkAction } from './navigation';

type Opening = Exclude<OverlayAction, { kind: 'close-overlay' }>;
type Placement = Pick<Opening, 'destination' | 'position' | 'manual' | 'dim' | 'outside' | 'animation'>;
export type OverlayCommand = { kind: Opening['kind']; placement: Placement } | { kind: 'close-overlay'; destination: string; animation?: Motion };
export type OverlayControl = { kind: 'overlay'; click: OverlayCommand; enter?: OverlayCommand; leave?: OverlayCommand };

export function resolveOverlayActions(ir: DesignIR, links: Map<string, LinkAction>, report: Finding) {
  const targets = new Map(ir.overlays?.targets.map(target => [target.boardId, target]));
  const byRoot = new Map(ir.boards.map(board => [board.root, board.id]));
  const nodes = new Map(ir.nodes.map(node => [node.id, node]));
  const navigationSources = new Set(ir.interactions.map(action => action.sourceId));
  const groups = new Map<string, OverlayAction[]>();
  const warn = (id: string, code: string, reason: string) => report(id, code, 'overlayActions', reason,
    'Review the authored trigger, placement and selected overlay destinations. Unsupported behavior is omitted.');
  for (const action of ir.overlayActions ?? []) {
    const actions = groups.get(action.sourceId) ?? [];
    actions.push(action);
    groups.set(action.sourceId, actions);
  }
  const controls = new Map<string, OverlayControl>();
  function hasText(id: string): boolean {
    const node = nodes.get(id);
    if (!node || 'value' in node.visible && !node.visible.value) return false;
    return ('value' in node.text && Boolean(node.text.value.characters.trim())) || node.children.some(hasText);
  }
  for (const [id, actions] of groups) {
    if (!nodes.get(id)?.parent) { warn(id, 'OVERLAY_ROOT_UNSUPPORTED', 'Use a discrete, focusable layer for an overlay action.'); continue; }
    let root = nodes.get(id)!;
    while (root.parent) root = nodes.get(root.parent)!;
    const owner = byRoot.get(root.id)!;
    const events = new Map<OverlayAction['trigger'], OverlayCommand>();
    const seen = new Set<OverlayAction['trigger']>();
    for (const action of actions) {
      if (seen.has(action.trigger)) continue;
      seen.add(action.trigger);
      if (actions.filter(item => item.trigger === action.trigger).length > 1 || action.trigger === 'click' && navigationSources.has(id)) {
        warn(id, `OVERLAY_CONFLICT_${action.trigger.toUpperCase().replace('-', '_')}`, `More than one action uses the ${action.trigger} trigger.`);
        if (action.trigger === 'click') links.delete(id);
        continue;
      }
      const destination = action.destination ?? owner;
      const target = targets.get(destination);
      if (!target) { warn(id, 'OVERLAY_TARGET_NOT_CONFIGURED', 'The authored overlay destination is unavailable or is not a configured overlay board.'); continue; }
      const animation = action.animation?.type === 'push' ? undefined : action.animation;
      if (action.animation?.type === 'push') warn(id, 'OVERLAY_PUSH_UNSUPPORTED', 'Penpot does not play push on overlay actions.');
      if (action.kind === 'close-overlay') { events.set(action.trigger, { kind: action.kind, destination, animation }); continue; }
      if (owner === destination || targets.get(owner)?.mode === 'modal' && target.mode === 'nonmodal') {
        warn(id, 'OVERLAY_STACK_UNSUPPORTED', 'An overlay cannot open itself, or open a nonmodal sibling above a modal dialog.'); continue;
      }
      if (action.relativeTo || action.position !== 'manual' && !ir.overlays?.confirmBoardAnchors) {
        warn(id, 'OVERLAY_ANCHOR_UNQUALIFIED', 'A reliable base-board anchor was not confirmed for this overlay.'); continue;
      }
      let manualFrame = nodes.get(nodes.get(id)?.parent ?? '');
      while (manualFrame?.parent && manualFrame.type !== 'board') manualFrame = nodes.get(manualFrame.parent);
      if (action.position === 'manual' && (!action.manual || manualFrame?.id !== root.id)) {
        warn(id, 'OVERLAY_MANUAL_UNQUALIFIED', 'Manual coordinates are supported only in the source root frame.'); continue;
      }
      events.set(action.trigger, { kind: action.kind, placement: { destination, position: action.position,
        manual: action.manual, dim: action.dim, outside: action.outside, animation } });
    }
    const click = events.get('click');
    const over = events.get('mouse-over');
    let enter = events.get('mouse-enter') ?? over;
    let leave = events.get('mouse-leave');
    if (enter || leave) {
      const destination = enter && enter.kind !== 'close-overlay' ? enter.placement.destination : undefined;
      if (!click || click.kind !== 'open-overlay' || !destination || destination !== click.placement.destination ||
          targets.get(destination)?.mode === 'modal' || enter?.kind !== 'open-overlay' || enter.placement.dim || enter.placement.outside ||
          (leave && (leave.kind !== 'close-overlay' || leave.destination !== destination)) || over && events.has('mouse-enter')) {
        warn(id, 'OVERLAY_HOVER_UNQUALIFIED', 'Hover needs an unambiguous nonmodal open action and a matching keyboard click alternative.');
        enter = undefined;
        leave = undefined;
      } else if (over && !leave) leave = { kind: 'close-overlay', destination };
    }
    if (click && !hasText(id)) warn(id, 'OVERLAY_CONTROL_UNNAMED', 'The overlay control has no readable authored text.');
    else if (click) controls.set(id, { kind: 'overlay', click, enter, leave });
  }
  for (const id of [...links.keys(), ...controls.keys()]) {
    let parent = nodes.get(id)?.parent;
    while (parent) {
      if (controls.delete(parent) || links.delete(parent)) warn(parent, 'OVERLAY_CONTROL_NESTING', 'An enclosing activation cannot contain another interactive control.');
      parent = nodes.get(parent)?.parent;
    }
  }
  return controls;
}
