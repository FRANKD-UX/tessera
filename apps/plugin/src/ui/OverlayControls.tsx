import type { OverlayConfiguration } from '@tessera/ir';
import styles from './panel.module.css';

export function OverlayControls({ candidates, configuration, disabled, update }: {
  candidates: { id: string; name?: string }[]; configuration: OverlayConfiguration; disabled: boolean;
  update: (next: OverlayConfiguration) => void;
}) {
  return <fieldset disabled={disabled}>
    <legend>Authored overlay destinations</legend>
    <p>Designate selected destination boards as overlays and supply an accessible name and modality. These boards are excluded from the page mapping.</p>
    {candidates.map(board => {
      const target = configuration.targets.find(item => item.boardId === board.id);
      const label = board.name ?? board.id;
      function replace(value?: OverlayConfiguration['targets'][number]) {
        const others = configuration.targets.filter(item => item.boardId !== board.id);
        update({ ...configuration, targets: value ? [...others, value].sort((a, b) => a.boardId < b.boardId ? -1 : 1) : others });
      }
      return <fieldset key={board.id}>
        <legend>{label}</legend>
        <label className={styles.acknowledge}><input type="checkbox" checked={Boolean(target)} onChange={event =>
          replace(event.target.checked ? { boardId: board.id, name: '', mode: 'nonmodal' } : undefined)} /> Use {label} as an overlay</label>
        {target && <>
          <label className={styles.acknowledge}>{label} accessible name <input value={target.name} onChange={event => replace({ ...target, name: event.target.value })} /></label>
          <label className={styles.acknowledge}>{label} modality <select value={target.mode} onChange={event =>
            replace({ ...target, mode: event.target.value === 'modal' ? 'modal' : 'nonmodal' })}>
            <option value="nonmodal">Nonmodal</option><option value="modal">Modal</option>
          </select></label>
        </>}
      </fieldset>;
    })}
    {configuration.targets.length > 0 && <label className={styles.acknowledge}>
      <input type="checkbox" checked={configuration.confirmBoardAnchors} onChange={event =>
        update({ ...configuration, confirmBoardAnchors: event.target.checked })} /> Use board alignment only after verifying automatic anchors are the base board
    </label>}
  </fieldset>;
}
