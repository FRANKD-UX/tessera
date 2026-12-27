import { buildZip } from '@tessera/exporter';
import type { PreparedExport } from '@tessera/exporter';

export type ZipRequest = { prepared: PreparedExport; acknowledged: boolean };
export type ZipResponse = { ok: true; bytes: Uint8Array<ArrayBuffer> } | { ok: false; message: string };

self.addEventListener('message', (event: MessageEvent<ZipRequest>) => {
  try {
    const bytes = buildZip(event.data.prepared, event.data.acknowledged);
    self.postMessage({ ok: true, bytes } satisfies ZipResponse, { transfer: [bytes.buffer] });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The project ZIP could not be built.';
    self.postMessage({ ok: false, message } satisfies ZipResponse);
  }
});
