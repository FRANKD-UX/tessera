import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { boardId, limits } from '@tessera/ir';
import { penpotOrigin } from '../config';
import { matchesSelection, protocolVersion, readResponse } from '../protocol';
import type { CaptureRequest, JobError, Request, Selection } from '../protocol';
import { decodeForExport, validateResult } from './result';
import { ExportPanel } from './ExportPanel';
import styles from './panel.module.css';

const selectionLabels: Record<Selection['status'], string> = {
  ready: 'Capture will include only the boards listed below and their descendants.',
  empty: 'Select at least one board in Penpot. No boards are captured by default.',
  'non-board': 'Select boards only. Shapes and the page root are not valid selections.',
  overlap: 'Select either a parent board or its nested board, not both.',
  'too-many': `Select no more than ${limits.boards} boards at once.`,
  'no-page': 'Open a Penpot design page before capturing.',
  'unsupported-version': 'This adapter requires Penpot 2.20.0.',
};
const errorLabels: Record<JobError, string> = {
  'invalid-selection': 'The requested boards are not the current valid selection. Refresh the selection and retry.',
  'stale-selection': 'The source changed during capture. Review your selection and retry.',
  busy: 'A capture is already running.',
  limit: 'The selection exceeds a capture limit. Select fewer or smaller boards.',
  'capture-failed': 'Penpot data could not be captured as valid IR. No result was saved.',
};
const phaseLabels = { nodes: 'Reading shapes', assets: 'Reading requested images', native: 'Reading native evidence', validate: 'Validating IR' };
const frameId = Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join('');

function send(request: Request) { window.parent.postMessage(request, penpotOrigin); }

function Panel() {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [images, setImages] = useState(false);
  const [native, setNative] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Waiting for Penpot…');
  const [error, setError] = useState('');
  const [result, setResult] = useState<Awaited<ReturnType<typeof validateResult>> | null>(null);
  const active = useRef<{ request: CaptureRequest; timer: number; receiving: boolean } | null>(null);
  const sequence = useRef(0);
  const captureMatches = result && selection?.status === 'ready' &&
    selection.scope.fileId === result.ir.source.fileId && selection.scope.pageId === result.ir.source.pageId &&
    selection.selected.length === result.ir.boards.length &&
    selection.selected.every(shape => result.ir.boards.some(board => board.id === boardId(selection.scope, shape.id)));

  useEffect(() => {
    function settle() {
      if (active.current) window.clearTimeout(active.current.timer);
      active.current = null;
      setBusy(false);
    }
    async function receive(event: MessageEvent<unknown>) {
      const response = readResponse(event, window.parent, penpotOrigin);
      if (!response) return;
      if (response.kind === 'selection') {
        setSelection(response.selection);
        const job = active.current;
        if (job && !matchesSelection(response.selection, job.request.scope, job.request.ids)) {
          send({ version: protocolVersion, kind: 'cancel', jobId: job.request.jobId });
          setStatus('Capture stopped.');
          setError(errorLabels['stale-selection']);
          settle();
          return;
        }
        setStatus(current => current === 'Waiting for Penpot…' ? 'Penpot connected.' : current);
        return;
      }
      if (response.kind === 'protocol-error') {
        setError('Penpot rejected an invalid Tessera message.');
        return;
      }
      const job = active.current;
      if (!job || response.jobId !== job.request.jobId) return;
      if (response.kind === 'cancelled') {
        setStatus('Capture cancelled.');
        settle();
      } else if (response.kind === 'progress') {
        setStatus(`${phaseLabels[response.phase]}… ${response.count || ''}`.trim());
      } else if (response.kind === 'error') {
        setStatus('Capture stopped.');
        setError(errorLabels[response.code]);
        settle();
      } else if (response.kind === 'result') {
        if (job.receiving) return;
        job.receiving = true;
        setStatus('Checking received IR and asset bytes…');
        try {
          const validated = await decodeForExport(validateResult(response.payload, job.request), () => active.current === job);
          if (active.current !== job) return;
          setResult(validated);
          setStatus('Capture complete.');
          settle();
        } catch {
          if (active.current !== job) return;
          setError('Received data failed IR or asset validation.');
          setStatus('Capture stopped.');
          settle();
        }
      }
    }
    window.addEventListener('message', receive);
    send({ version: protocolVersion, kind: 'inspect' });
    return () => {
      window.removeEventListener('message', receive);
      if (active.current) {
        send({ version: protocolVersion, kind: 'cancel', jobId: active.current.request.jobId });
        window.clearTimeout(active.current.timer);
        active.current = null;
      }
    };
  }, []);

  function begin() {
    if (selection?.status !== 'ready' || active.current) return;
    const request: CaptureRequest = {
      version: protocolVersion, kind: 'capture', jobId: `${frameId}-${++sequence.current}`,
      scope: selection.scope, ids: selection.selected.map(shape => shape.id), options: { images, native },
    };
    const timer = window.setTimeout(() => {
      if (active.current?.request !== request) return;
      send({ version: protocolVersion, kind: 'cancel', jobId: request.jobId });
      setError('The capture timed out. Refresh the selection and retry.');
      setStatus('Capture stopped.');
      active.current = null;
      setBusy(false);
    }, 90_000);
    active.current = { request, timer, receiving: false };
    setBusy(true);
    setError('');
    setResult(null);
    setStatus('Starting capture…');
    send(request);
  }

  function cancel() {
    const job = active.current;
    if (!job) return;
    send({ version: protocolVersion, kind: 'cancel', jobId: job.request.jobId });
    window.clearTimeout(job.timer);
    active.current = null;
    setBusy(false);
    setStatus('Capture cancelled.');
  }

  return <main className={styles.panel}>
    <header><h1>Tessera</h1><p>Read-only design capture and editable React export</p></header>
    <section aria-labelledby="selection-heading">
      <h2 id="selection-heading">Board selection</h2>
      <p data-testid="selection">{selection ? selectionLabels[selection.status] : 'Connect to Penpot to inspect the selection.'}</p>
      {!!selection?.selected.length && <ul>{selection.selected.map(shape => <li key={shape.id}>{shape.name || 'Unnamed shape'}{shape.isBoard ? '' : ' (not a board)'}</li>)}</ul>}
      <div className={styles.options}>
        <label><input type="checkbox" checked={images} disabled={busy} onChange={event => setImages(event.target.checked)} /> Read Penpot-hosted image fills</label>
        <label><input type="checkbox" checked={native} disabled={busy} onChange={event => setNative(event.target.checked)} /> Capture native snippets as evidence</label>
      </div>
      <div className={styles.actions}>
        <button disabled={busy} onClick={() => { setError(''); send({ version: protocolVersion, kind: 'inspect' }); }}>Refresh selection</button>
        <button className={styles.primary} disabled={busy || selection?.status !== 'ready'} onClick={begin}>Capture selected boards</button>
        <button disabled={!busy} onClick={cancel}>Cancel</button>
      </div>
      <p role="status">{status}</p>
      {error && <p role="alert">{error}</p>}
    </section>
    {result && (captureMatches ? <ExportPanel capture={result.payload} ir={result.ir} /> : <section>
      <p>The board selection changed. Capture the selected boards again to export.</p>
    </section>)}
    {result && <section aria-labelledby="capture-heading">
      <h2 id="capture-heading">Captured IR</h2>
      <p data-testid="summary">{result.ir.boards.length} boards · {result.ir.nodes.length} nodes · {result.ir.assets.length} captured images · {result.ir.diagnostics.length} diagnostics</p>
      <p>{result.ir.diagnostics.some(item => item.fidelityLoss) ? 'Partial capture: review fidelity diagnostics.' : 'No fidelity loss was reported for this capture subset.'}</p>
      {!!result.ir.diagnostics.length && <details>
        <summary>Source-linked diagnostics</summary>
        <ul>{result.ir.diagnostics.map(item => <li key={item.id}><strong>{item.code}</strong>: {item.reason} {item.resolution}<br /><code>{item.sourceIds.join(', ')} · {item.path}</code></li>)}</ul>
      </details>}
      <details><summary>Inspect normalized JSON</summary><pre data-testid="ir">{result.payload.irJson}</pre></details>
      {!!result.payload.native.length && <details><summary>Inspect native evidence (plain text)</summary>
        <pre data-testid="native">{JSON.stringify(result.payload.native, null, 2)}</pre>
      </details>}
    </section>}
  </main>;
}

createRoot(document.getElementById('root')!).render(<Panel />);
