import { useEffect, useMemo, useRef, useState } from 'react';
import { buildZip, prepareExport } from '@tessera/exporter';
import type { ImagePermission } from '@tessera/exporter';
import type { Asset } from '@tessera/ir';
import type { Payload } from '../protocol';
import styles from './panel.module.css';

export function ExportPanel({ capture, assets }: { capture: Payload; assets: readonly Asset[] }) {
  const [permissions, setPermissions] = useState<ReadonlyMap<string, ImagePermission>>(() => new Map());
  const assetChoices = useMemo(() => {
    const decodable = new Set(capture.bytes.map(attachment => attachment.id));
    return [...new Map(assets.filter(asset => decodable.has(asset.id)).map(asset => [asset.digest, asset])).values()];
  }, [assets, capture]);
  const preflight = useMemo(() => {
    try { return { prepared: prepareExport(capture.irJson, capture.bytes, permissions), error: '' }; }
    catch (error) { return { prepared: null, error: error instanceof Error ? error.message : 'Export preflight failed.' }; }
  }, [capture, permissions]);
  const [acknowledged, setAcknowledged] = useState(false);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [download, setDownload] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const objectUrl = useRef('');
  const { prepared } = preflight;

  useEffect(() => () => {
    window.clearTimeout(timer.current);
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
  }, []);

  function dropDownload() {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = '';
    setDownload('');
  }

  function createZip() {
    if (!prepared || prepared.blocked || (prepared.partial && !acknowledged) || timer.current !== undefined) return;
    dropDownload();
    setError('');
    setBusy(true);
    setStatus('Packaging React source and local assets…');
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      try {
        const bytes = buildZip(prepared, acknowledged);
        objectUrl.current = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
        setDownload(objectUrl.current);
        setStatus('Project ZIP ready.');
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : 'The project ZIP could not be built.');
        setStatus('Export stopped.');
      } finally {
        setBusy(false);
      }
    }, 32);
  }

  function cancel() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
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

  return <section aria-labelledby="export-heading">
    <h2 id="export-heading">React project export</h2>
    <p>This export uses the captured board snapshot. Recapture to include newer edits.</p>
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
