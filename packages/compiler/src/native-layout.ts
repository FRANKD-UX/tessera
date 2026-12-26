import type { FlowLayout, Node } from '@tessera/ir';
import type { PropertyToken } from './tokens';
import { observation } from './style-values';

type Point = { x: number; y: number };
type Size = { width: number; height: number };
type Finding = (code: string, path: string, reason: string) => void;
const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
const px = (value: number) => `${value}px`;
const lengthToken = ['spacing', 'dimension'] as const;

export function validContainer(node: Node, children: readonly Node[]) {
  const flow = node.flow;
  return Boolean(flow && children.every(child => {
    if (!child.flowItem) return false;
    if (child.flowItem.absolute) return true;
    if (observation(child.geometry.rotation) || observation(child.geometry.flipX) || observation(child.geometry.flipY) || observation(child.geometry.matrix)) return false;
    if (flow.kind !== 'grid') return true;
    const cell = child.flowItem.cell;
    return cell && cell.row + cell.rowSpan - 1 <= flow.rows.length && cell.column + cell.columnSpan - 1 <= flow.columns.length;
  }));
}

export function layoutOrder(flow: FlowLayout | undefined, children: Node[]) {
  if (!flow) return children;
  // The pinned Penpot renderer traverses storage forward for reverse flex directions and
  // backward for normal ones. Both use a positive physical placement axis, including wrap.
  const direction = flow.kind === 'flex' && flow.direction.endsWith('-reverse') ? 1 : -1;
  return [...children].sort((a, b) => direction * (a.sourceIndex - b.sourceIndex));
}

export function supportsAutoGrid(flow: FlowLayout | undefined, children: Node[]) {
  if (flow?.kind !== 'grid') return false;
  return children.filter(child => !child.flowItem?.absolute).every((child, index) => {
    const cell = child.flowItem?.cell;
    const [row, column] = flow.direction === 'row' ? [Math.floor(index / flow.columns.length) + 1, index % flow.columns.length + 1]
      : [index % flow.rows.length + 1, Math.floor(index / flow.rows.length) + 1];
    return cell?.mode === 'auto' && cell.rowSpan === 1 && cell.columnSpan === 1 && cell.row === row && cell.column === column;
  });
}

function containerStyles(flow: FlowLayout, token: PropertyToken) {
  const result = [`display: ${flow.kind}`,
    `row-gap: ${token('rowGap', px(flow.rowGap), ...lengthToken)}`,
    `column-gap: ${token('columnGap', px(flow.columnGap), ...lengthToken)}`,
    `padding: ${flow.padding.map((value, i) => token(`padding${sides[i]}`, px(value), ...lengthToken)).join(' ')}`];
  if (flow.kind === 'flex') {
    result.push(`flex-direction: ${flow.direction.replace('-reverse', '')}`);
    result.push(`flex-wrap: ${flow.wrap ?? 'nowrap'}`);
  } else {
    const gridTrack = (track: typeof flow.rows[number]) => {
      if (track.type === 'auto') return 'auto';
      if (track.type === 'flex') return `minmax(0, ${track.value}fr)`;
      return track.type === 'percent' ? `${track.value}%` : px(track.value);
    };
    result.push(`grid-template-columns: ${flow.columns.map(gridTrack).join(' ')}`,
      `grid-template-rows: ${flow.rows.map(gridTrack).join(' ')}`, `grid-auto-flow: ${flow.direction}`);
    if (flow.justifyItems) result.push(`justify-items: ${flow.justifyItems}`);
  }
  if (flow.alignItems) result.push(`align-items: ${flow.alignItems}`);
  if (flow.alignContent) result.push(`align-content: ${flow.alignContent}`);
  if (flow.justifyContent) result.push(`justify-content: ${flow.justifyContent}`);
  return result;
}

function itemStyles(node: Node, parent: FlowLayout, autoGrid: boolean, token: PropertyToken, finding: Finding) {
  const item = node.flowItem!;
  const result = [];
  for (const key of ['minWidth', 'maxWidth', 'minHeight', 'maxHeight'] as const) {
    const bound = item[key];
    if (bound !== undefined) result.push(`${key.replace(/([A-Z])/g, c => `-${c.toLowerCase()}`)}: ${token(`layoutItem${key[0]!.toUpperCase()}${key.slice(1, 4)}`, px(bound), 'sizing', 'dimension')}`);
  }
  if (item.zIndex) result.push(`z-index: ${item.zIndex}`);
  if (item.absolute) {
    if (item.margin.some(Boolean)) finding('ABSOLUTE_LAYOUT_MARGIN', 'flowItem.margin', 'Absolute layout children use measured offsets; flow margins are not applied.');
    return result;
  }
  const margin = item.margin.map((value, i) => token(`margin${sides[i]}`, px(value), ...lengthToken));
  if (margin.some(value => value !== '0px')) result.push(`margin: ${margin.join(' ')}`);
  const { horizontalSizing: width, verticalSizing: height } = item;
  if (parent.kind === 'flex') {
    const row = parent.direction.startsWith('row');
    const main = row ? width : height;
    const cross = row ? height : width;
    result.push(main === 'fill' ? 'flex: 1 1 0px' : 'flex: 0 0 auto');
    if (width === 'fill' && item.minWidth === undefined) result.push('min-width: 0');
    if (height === 'fill' && item.minHeight === undefined) result.push('min-height: 0');
    if (cross === 'fill') result.push('align-self: stretch');
    else if (item.align && item.align !== 'auto') result.push(`align-self: ${item.align}`);
  } else {
    const cell = item.cell!;
    if (!autoGrid) {
      result.push(`grid-column: ${cell.column} / span ${cell.columnSpan}`, `grid-row: ${cell.row} / span ${cell.rowSpan}`);
      if (cell.mode === 'area' || cell.mode === 'auto') finding('GRID_RESOLVED_CELL', 'flowItem.cell',
        'This area or mixed auto arrangement retains its observed cell; general recomputation is not qualified.');
    }
    if (width === 'fill' && item.minWidth === undefined) result.push('min-width: 0');
    if (height === 'fill' && item.minHeight === undefined) result.push('min-height: 0');
    if (width === 'fill') result.push('justify-self: stretch');
    else if (cell.justify && cell.justify !== 'auto') result.push(`justify-self: ${cell.justify}`);
    if (height === 'fill') result.push('align-self: stretch');
    else if (cell.align && cell.align !== 'auto') result.push(`align-self: ${cell.align}`);
  }
  return result;
}

function axisPlacement(mode: string | undefined, sizeProperty: string, start: string, end: string,
  offset: number, size: number, parent: number) {
  const trailing = parent - offset - size;
  if (!parent) return [`${start}: ${px(offset)}`];
  switch (mode) {
    case 'right': case 'bottom': return [`${end}: ${px(trailing)}`];
    case 'leftright': case 'topbottom': return [`${start}: ${px(offset)}`, `${end}: ${px(trailing)}`, `${sizeProperty}: auto`];
    case 'center': return [`${start}: calc(50% ${offset - parent / 2 < 0 ? '-' : '+'} ${px(Math.abs(offset - parent / 2))})`];
    case 'scale': return [`${start}: ${offset * 100 / parent}%`, `${sizeProperty}: ${size * 100 / parent}%`];
    default: return [`${start}: ${px(offset)}`];
  }
}

export function nativeStyles(node: Node, parent: Node | undefined, flow: FlowLayout | undefined, parentFlow: FlowLayout | undefined,
  size: Size, offset: Point | undefined, autoGrid: boolean, token: PropertyToken, finding: Finding) {
  const item = parentFlow && node.flowItem;
  const inFlow = Boolean(item && !item.absolute);
  const widthSizing = inFlow ? item!.horizontalSizing : !parent ? flow?.horizontalSizing : undefined;
  const heightSizing = inFlow ? item!.verticalSizing : !parent ? flow?.verticalSizing : undefined;
  const width = widthSizing === 'auto' ? 'max-content' : widthSizing === 'fill' ? 'auto'
    : token('width', px(size.width), 'sizing', 'dimension');
  const height = heightSizing === 'auto' || heightSizing === 'fill' ? 'auto' : token('height', px(size.height), 'sizing', 'dimension');
  const box = [!parent || inFlow ? 'position: relative' : 'position: absolute', `width: ${width}`, `height: ${height}`, 'box-sizing: border-box'];
  if (!parent && flow) box.push('max-width: 100%');
  const placement = item && parentFlow ? itemStyles(node, parentFlow, autoGrid, token, finding) : [];
  if (offset && parent && !inFlow) {
    const transformed = observation(node.geometry.rotation) || observation(node.geometry.flipX) || observation(node.geometry.flipY) || observation(node.geometry.matrix);
    const constrained = node.constraints && (node.constraints.horizontal && node.constraints.horizontal !== 'left' || node.constraints.vertical && node.constraints.vertical !== 'top');
    if (transformed && constrained) finding('CONSTRAINT_TRANSFORM', 'constraints', 'Constraints combined with a transform use their measured offsets.');
    const { width: parentWidth, height: parentHeight } = parent.geometry.pageBounds;
    placement.push(...axisPlacement(transformed ? undefined : node.constraints?.horizontal, 'width', 'left', 'right', offset.x, size.width, parentWidth),
      ...axisPlacement(transformed ? undefined : node.constraints?.vertical, 'height', 'top', 'bottom', offset.y, size.height, parentHeight));
  }
  return { box, placement, container: flow ? containerStyles(flow, token) : [],
    fluidText: node.type === 'text' && inFlow && (widthSizing !== 'fix' || heightSizing !== 'fix') };
}
