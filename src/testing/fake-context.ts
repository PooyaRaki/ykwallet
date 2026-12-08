import { EventEmitter } from 'node:events';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import type { PcscContext } from '#src/core/pcsc/pcsc-context.types.ts';

/** A fake PC/SC context. */
export class FakeContext extends EventEmitter implements PcscContext {
  /** Number of times close was called. */
  closeCount = 0;
  /** The readers announced, by name. */
  readonly readers: Record<string, FakeReader> = {};

  /** Counts the close. */
  close(): void {
    this.closeCount += 1;
  }

  /**
   * Announces a reader, optionally with a card present right away.
   *
   * @param {FakeReader} reader - The reader to announce.
   * @param {boolean} [present] - Whether a card is inserted at once (default `true`).
   */
  attach(reader: FakeReader, present?: boolean): void {
    this.readers[reader.name] = reader;
    this.emit('reader', reader);
    if (present ?? true) {
      reader.setCardPresent(true);
    }
  }
}
