import { responsiveRoles } from '@tessera/ir';
import type { ResponsiveRole } from '@tessera/ir';
import styles from './panel.module.css';

export type PageDraft = { name: string; path: string; choices: Partial<Record<ResponsiveRole, string>> };
type BoardChoice = { id: string; name?: string; width: number; height: number };

export function RouteControls({ pages, landing, boards, breakpoints, disabled, updatePages, updateLanding, updateBreakpoint }: {
  pages: PageDraft[]; landing: number | undefined; boards: BoardChoice[]; breakpoints: { tablet: string; desktop: string }; disabled: boolean;
  updatePages: (next: PageDraft[]) => void; updateLanding: (index: number | undefined) => void;
  updateBreakpoint: (role: 'tablet' | 'desktop', value: string) => void;
}) {
  function replace(index: number, next: PageDraft) {
    updatePages(pages.map((page, i) => i === index ? next : page));
  }
  function remove(index: number) {
    updatePages(pages.filter((_, i) => i !== index));
    if (landing !== undefined && index <= landing) updateLanding(index === landing ? undefined : landing - 1);
  }
  return <fieldset disabled={disabled}>
    <legend>Explicit routed pages</legend>
    <p>Map each captured board once. Enter URL paths and choose the landing page. Authored links follow the mapped identity of their captured destination.</p>
    {(['tablet', 'desktop'] as const).map(role => <label key={role} className={styles.acknowledge}>
      {role === 'tablet' ? 'Routed Tablet starts at (px)' : 'Routed Desktop starts at (px)'}{' '}
      <input inputMode="numeric" value={breakpoints[role]} onChange={event => updateBreakpoint(role, event.target.value)} />
    </label>)}
    {pages.map((page, index) => <fieldset key={index}>
      <legend>Page {index + 1}</legend>
      <label className={styles.acknowledge}>Page {index + 1} name{' '}
        <input value={page.name} onChange={event => replace(index, { ...page, name: event.target.value })} />
      </label>
      <label className={styles.acknowledge}>Page {index + 1} path{' '}
        <input value={page.path} placeholder="/work" onChange={event => replace(index, { ...page, path: event.target.value })} />
      </label>
      {responsiveRoles.map(role => <label key={role} className={styles.acknowledge}>Page {index + 1} {role} board{' '}
        <select aria-label={`Page ${index + 1} ${role} board`} value={page.choices[role] ?? ''} onChange={event =>
          replace(index, { ...page, choices: { ...page.choices, [role]: event.target.value } })}>
          <option value="">Choose a captured board</option>
          {boards.map(board => <option key={board.id} value={board.id}>{board.name ?? board.id} ({Math.round(board.width)} × {Math.round(board.height)})</option>)}
        </select>
      </label>)}
      <label className={styles.acknowledge}>
        <input type="radio" name="route-landing" checked={landing === index} onChange={() => updateLanding(index)} /> Make page {index + 1} the landing page
      </label>
      <button type="button" onClick={() => remove(index)}>Remove page {index + 1}</button>
    </fieldset>)}
    <button type="button" disabled={pages.length >= Math.floor(boards.length / 3)} onClick={() => updatePages([...pages, { name: '', path: '', choices: {} }])}>
      Add logical page
    </button>
  </fieldset>;
}
