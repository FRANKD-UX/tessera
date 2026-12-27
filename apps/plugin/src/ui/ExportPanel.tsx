import { useEffect, useMemo, useRef, useState } from 'react';
import { prepareExport } from '@tessera/exporter';
import type { ImagePermission } from '@tessera/exporter';
import { responsiveRoles, validateOverlayConfiguration, validateResponsiveMapping, validateRoutes } from '@tessera/ir';
import type { DesignIR, OverlayConfiguration, ResponsiveRole } from '@tessera/ir';
import type { Payload } from '../protocol';
import styles from './panel.module.css';
import { RouteControls } from './RouteControls';
import type { PageDraft } from './RouteControls';
import { OverlayControls } from './OverlayControls';
import type { ZipRequest, ZipResponse } from './zip.worker';

export function ExportPanel({ capture, ir }: { capture: Payload; ir: DesignIR }) {
  const assets = ir.assets;
  const [permissions, setPermissions] = useState<ReadonlyMap<string, ImagePermission>>(() => new Map());
  const [responsive, setResponsive] = useState(false);
  const [boardChoices, setBoardChoices] = useState<Partial<Record<ResponsiveRole, string>>>({});
  const [breakpoints, setBreakpoints] = useState({ tablet: '', desktop: '' });
  const [routed, setRouted] = useState(false);
  const [pages, setPages] = useState<PageDraft[]>([]);
  const [landing, setLanding] = useState<number>();
  const [overlays, setOverlays] = useState<OverlayConfiguration>({ targets: [], confirmBoardAnchors: false });
  const boardNames = useMemo(() => {
    const names = new Map(ir.nodes.map(node => [node.id, 'value' in node.name ? node.name.value : node.sourceId]));
    return ir.boards.map(board => ({ ...board, name: names.get(board.root) }));
  }, [ir]);
  const pageBoards = useMemo(() => boardNames.filter(board => !overlays.targets.some(target => target.boardId === board.id)), [boardNames, overlays]);
  const overlayCandidates = boardNames.filter(board => ir.overlayActions?.some(action => action.kind !== 'close-overlay' && action.destination === board.id));
  const assetChoices = useMemo(() => {
    const decodable = new Set(capture.bytes.map(attachment => attachment.id));
    return [...new Map(assets.filter(asset => decodable.has(asset.id)).map(asset => [asset.digest, asset])).values()];
  }, [assets, capture]);
  const preflight = useMemo(() => {
    const configured = overlays.targets.length ? validateOverlayConfiguration(overlays, ir.boards) : undefined;
    if (configured && !configured.ok) return { prepared: null, error: configured.issue };
    const sources = { nodes: ir.nodes, boards: pageBoards };
    const minWidth = (role: ResponsiveRole) => role === 'mobile' ? 0 : /^\d+$/.test(breakpoints[role]) ? Number(breakpoints[role]) : NaN;
    const mapping = responsive ? validateResponsiveMapping(responsiveRoles.map(role => ({ role, boardId: boardChoices[role] ?? '',
      minWidth: minWidth(role) })), sources) : undefined;
    if (mapping && !mapping.ok) return { prepared: null, error: mapping.issue, configured: undefined };
    const routePlan = routed ? validateRoutes({ landing: landing === undefined ? '' : pages[landing]?.path,
      pages: pages.map(page => ({ name: page.name, path: page.path,
        viewports: responsiveRoles.map(role => ({ role, boardId: page.choices[role] ?? '', minWidth: minWidth(role) })) })) }, sources) : undefined;
    if (routePlan && !routePlan.ok) return { prepared: null, error: routePlan.issue };
    try { return { prepared: prepareExport(capture.irJson, capture.bytes, permissions, mapping?.mapping, routePlan?.routes, configured?.configuration),
      error: '', configured: mapping?.mapping, routePlan: routePlan?.routes }; }
    catch (error) { return { prepared: null, error: error instanceof Error ? error.message : 'Export preflight failed.' }; }
  }, [capture, permissions, responsive, routed, pages, landing, boardChoices, breakpoints, ir, overlays, pageBoards]);
  const [acknowledged, setAcknowledged] = useState(false);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [download, setDownload] = useState('');
  const zipWorker = useRef<Worker | null>(null);
  const objectUrl = useRef('');
  const { prepared } = preflight;

  useEffect(() => () => {
    zipWorker.current?.terminate();
    zipWorker.current = null;
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
  }, []);

  function dropDownload() {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = '';
    setDownload('');
  }

  function createZip() {
    if (!prepared || prepared.blocked || (prepared.partial && !acknowledged) || zipWorker.current) return;
    dropDownload();
    setError('');
    setBusy(true);
    setStatus('Packaging React source and local assets…');
    function fail(message: string) {
      setError(message);
      setStatus('Export stopped.');
      setBusy(false);
    }
    try {
      const worker = new Worker(new URL('./zip.worker.ts', import.meta.url), { type: 'module' });
      zipWorker.current = worker;
      const retire = () => {
        if (zipWorker.current !== worker) return false;
        worker.terminate();
        zipWorker.current = null;
        return true;
      };
      worker.onmessage = ({ data }: MessageEvent<ZipResponse>) => {
        if (!retire()) return;
        if (!data.ok) { fail(data.message); return; }
        try {
          objectUrl.current = URL.createObjectURL(new Blob([data.bytes], { type: 'application/zip' }));
          setDownload(objectUrl.current);
          setStatus('Project ZIP ready.');
          setBusy(false);
        } catch { fail('The project download could not be prepared.'); }
      };
      worker.onerror = worker.onmessageerror = () => {
        if (retire()) fail('The ZIP worker could not complete. Build the project again.');
      };
      worker.postMessage({ prepared, acknowledged } satisfies ZipRequest);
    } catch {
      zipWorker.current?.terminate();
      zipWorker.current = null;
      fail('The ZIP worker could not start. Build the project again.');
    }
  }

  function cancel() {
    zipWorker.current?.terminate();
    zipWorker.current = null;
    dropDownload();
    setBusy(false);
    setStatus('Export cancelled.');
  }

  function setImagePermission(digest: string, choice: string) {
    const next = new Map(permissions);
    if (choice === 'owned' || choice === 'redistribution-permitted') next.set(digest, choice);
    else next.delete(digest);
    setPermissions(next);
    setAcknowledged(false);
    dropDownload();
    setStatus('');
    setError('');
  }

  function resetPreflight() {
    setAcknowledged(false);
    dropDownload();
    setStatus('');
    setError('');
  }

  return <section aria-labelledby="export-heading">
    <h2 id="export-heading">React project export</h2>
    <p>This export uses the captured board snapshot. Recapture to include newer edits.</p>
    {overlayCandidates.length > 0 && <OverlayControls candidates={overlayCandidates} configuration={overlays} disabled={busy}
      update={next => { setOverlays(next); resetPreflight(); }} />}
    {pageBoards.length > 1 && <label className={styles.acknowledge}>
      <input type="checkbox" checked={responsive} disabled={busy} onChange={event => {
        setResponsive(event.target.checked); if (event.target.checked) setRouted(false); resetPreflight();
      }} /> Map captured boards to responsive viewports
    </label>}
    {responsive && <fieldset disabled={busy}>
      <legend>Explicit responsive mapping</legend>
      <p>Choose three distinct boards. Mobile starts at 0 px; each range ends just before the next. Board names do not establish a relationship.</p>
      {responsiveRoles.map(role => {
        const label = role.charAt(0).toUpperCase() + role.slice(1);
        return <div key={role}>
          <label className={styles.acknowledge}>{label} board{' '}
            <select aria-label={`${label} board`} value={boardChoices[role] ?? ''} onChange={event => {
              setBoardChoices({ ...boardChoices, [role]: event.target.value }); resetPreflight();
            }}>
              <option value="">Choose a captured board</option>
               {pageBoards.map(board => <option key={board.id} value={board.id}>
                {board.name ?? board.root} ({Math.round(board.width)} × {Math.round(board.height)}) · {board.root.split(':').at(-1)}
              </option>)}
            </select>
          </label>
          {role !== 'mobile' && <label className={styles.acknowledge}>{label} starts at (px){' '}
            <input type="text" inputMode="numeric" value={breakpoints[role]} onChange={event => {
              setBreakpoints({ ...breakpoints, [role]: event.target.value }); resetPreflight();
            }} />
          </label>}
        </div>;
      })}
      {preflight.configured && <details><summary>Validated responsive IR</summary>
        <pre data-testid="responsive-ir">{JSON.stringify({ ...ir, responsive: preflight.configured }, null, 2)}</pre>
      </details>}
    </fieldset>}
    {pageBoards.length >= 6 && <label className={styles.acknowledge}>
      <input type="checkbox" checked={routed} disabled={busy} onChange={event => {
        setRouted(event.target.checked); if (event.target.checked) setResponsive(false); resetPreflight();
      }} /> Configure routed pages
    </label>}
    {routed && <RouteControls pages={pages} landing={landing} boards={pageBoards} breakpoints={breakpoints} disabled={busy}
      updatePages={next => { setPages(next); resetPreflight(); }} updateLanding={next => { setLanding(next); resetPreflight(); }}
      updateBreakpoint={(role, value) => { setBreakpoints({ ...breakpoints, [role]: value }); resetPreflight(); }} />}
    {preflight.routePlan && <details>
      <summary>Validated routing IR</summary>
      <pre data-testid="routing-ir">{JSON.stringify({ ...ir, routes: preflight.routePlan, overlays: overlays.targets.length ? overlays : undefined }, null, 2)}</pre>
    </details>}
    {preflight.routePlan && ir.interactions.length > 0 && <details>
      <summary>Authored navigation destinations ({ir.interactions.length})</summary>
      <ul>{ir.interactions.map((item, index) => <li key={`${item.sourceId}:${index}`}>
        <code>{item.sourceId}</code>{' → '}{item.kind === 'navigate'
          ? preflight.routePlan?.pages.find(page => page.viewports.some(view => view.boardId === item.destination))?.path ?? 'Unselected authored board'
          : item.kind === 'external' ? item.url : 'Previous screen'}
      </li>)}</ul>
    </details>}
    {preflight.error && <p role="alert">{preflight.error}</p>}
    {prepared && <>
      <p data-testid="export-preflight">{prepared.blocked ? 'Export blocked. Resolve the blocking findings.'
        : prepared.partial ? 'Partial export. Review the findings before building the ZIP.' : 'Export ready to build.'}</p>
      {!!prepared.diagnostics.length && <details>
        <summary>Review export findings ({prepared.diagnostics.length})</summary>
        <ul>{prepared.diagnostics.map(item => <li key={item.id}>
          <strong>{item.severity.toUpperCase()} · {item.code}</strong>: {item.reason} {item.resolution}
          <br /><code>{item.sourceIds.join(', ')} · {item.path}</code>
        </li>)}</ul>
      </details>}
      {!prepared.blocked && <>
        {!!assetChoices.length && <fieldset>
          <legend>Image redistribution permissions</legend>
          <p>Only include images you own or have permission to redistribute. Include any required attribution or license notices separately.</p>
          {assetChoices.map(asset => <label key={asset.digest} className={styles.acknowledge}>
            {asset.displayName || 'Image'} · {asset.width}×{asset.height} · {asset.digest.slice(0, 12)}{' '}
            <select data-testid="image-permission" disabled={busy} value={permissions.get(asset.digest) ?? ''}
              onChange={event => setImagePermission(asset.digest, event.target.value)}>
              <option value="">Do not include</option>
              <option value="owned">I own this image and can redistribute it</option>
              <option value="redistribution-permitted">I have permission to redistribute it</option>
            </select>
          </label>)}
        </fieldset>}
        {prepared.partial && <label className={styles.acknowledge}>
          <input type="checkbox" disabled={busy} checked={acknowledged} onChange={event => {
            setAcknowledged(event.target.checked);
            dropDownload();
            setStatus('');
          }} /> I acknowledge the partial export findings for this capture.
        </label>}
        <div className={styles.actions}>
          <button disabled={busy || (prepared.partial && !acknowledged)} onClick={createZip}>Build project ZIP</button>
          {busy && <button onClick={cancel}>Cancel ZIP build</button>}
        </div>
      </>}
    </>}
    <p aria-live="polite" data-testid="export-status">{status}</p>
    {error && <p role="alert">{error}</p>}
    {download && <a className={styles.download} href={download} download="tessera-react-project.zip">Download project ZIP</a>}
  </section>;
}
