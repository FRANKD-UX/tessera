import type { Penpot } from '@penpot/plugin-types';
import { capture, CaptureError } from './capture';
import { CaptureJob } from './job';
import { isReady, matchesSelection, readSelection } from './selection';
import { protocolVersion, readRequest } from '../protocol';
import type { CaptureRequest, Response } from '../protocol';

const cancelled = new Error('Cancelled by the user.');
type Publish = (response: Response) => void;

export function connectHost(host: Penpot, publish: Publish) {
  let active: { request: CaptureRequest; job: CaptureJob } | undefined;
  let connected = false;

  function selectionChanged() {
    const selection = readSelection(host);
    if (active && (!isReady(selection) || !matchesSelection(selection.view, active.request.scope, active.request.ids))) {
      active.job.cancel(new CaptureError('stale-selection'));
    }
    if (connected) publish({ version: protocolVersion, kind: 'selection', selection: selection.view });
  }

  host.on('selectionchange', selectionChanged);
  host.on('pagechange', selectionChanged);
  host.on('filechange', selectionChanged);

  async function run(request: CaptureRequest) {
    const jobId = request.jobId;
    if (active) {
      publish({ version: protocolVersion, kind: 'error', jobId, code: 'busy' });
      return;
    }
    const selection = readSelection(host);
    if (!isReady(selection) || !matchesSelection(selection.view, request.scope, request.ids)) {
      publish({ version: protocolVersion, kind: 'error', jobId, code: 'invalid-selection' });
      return;
    }
    const job = new CaptureJob();
    active = { request, job };
    const listeners: symbol[] = [];
    try {
      const data = await capture(host, selection, request, job, (phase, count) => {
        job.throwIfCancelled();
        publish({ version: protocolVersion, kind: 'progress', jobId, phase, count });
      }, shapeId => {
        listeners.push(host.on('shapechange', () => job.cancel(new CaptureError('stale-selection')), { shapeId }));
      });
      const live = readSelection(host);
      job.throwIfCancelled();
      if (!isReady(live) || !matchesSelection(live.view, request.scope, request.ids)) throw new CaptureError('stale-selection');
      publish({ version: protocolVersion, kind: 'result', jobId, payload: data });
    } catch (error) {
      if (job.reason === cancelled) publish({ version: protocolVersion, kind: 'cancelled', jobId });
      else publish({ version: protocolVersion, kind: 'error', jobId, code: error instanceof CaptureError ? error.code : 'capture-failed' });
    } finally {
      for (const listener of listeners) host.off(listener);
      active = undefined;
    }
  }

  return (input: unknown) => {
    const request = readRequest(input);
    if (!request) {
      publish({ version: protocolVersion, kind: 'protocol-error' });
      return;
    }
    if (request.kind === 'inspect') {
      connected = true;
      selectionChanged();
    } else if (request.kind === 'cancel') {
      if (active?.request.jobId === request.jobId) active.job.cancel(cancelled);
    } else {
      void run(request);
    }
  };
}
