import { EventEmitter } from 'node:events';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import type { PcscContext } from '#src/core/pcsc/pcsc.types.ts';

/** A fake PC/SC context. */
export class FakeContext extends EventEmitter implements PcscContext {
  /** Number of times close was called. */
  closeCount = 0;

  /** Counts the close. */
  close(): void {
    this.closeCount += 1;
  }

  /**
   * Announces a reader, optionally with a card isPresent right away.
   *
   * @param {FakeReader} reader - The reader to announce.
   * @param {boolean} [isPresent] - Whether a card is inserted at once (default `true`).
   */
  attach(reader: FakeReader, isPresent?: boolean): void {
    this.emit('reader', reader);
    if (isPresent ?? true) {
      reader.setCardPresent(true);
    }
  }
}
