/** The Penpot compartment provides timers but no DOM AbortController. */
export class CaptureJob {
  #reason: Error | undefined;
  #listeners = new Set<(reason: Error) => void>();

  get reason() { return this.#reason; }

  cancel(reason: Error) {
    if (this.#reason) return;
    this.#reason = reason;
    for (const notify of this.#listeners) notify(reason);
    this.#listeners.clear();
  }

  throwIfCancelled() {
    if (this.#reason) throw this.#reason;
  }

  onCancel(notify: (reason: Error) => void) {
    if (this.#reason) notify(this.#reason);
    else this.#listeners.add(notify);
    return () => this.#listeners.delete(notify);
  }
}
