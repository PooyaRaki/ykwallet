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
   * Announces a reader, optionally with a card present right away.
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

  /**
   * Announces every reader, then that each holds a card: the order one poll of the PC/SC worker sends them in.
   *
   * @param {readonly FakeReader[]} readers - The readers to announce, in order.
   */
  attachAll(readers: readonly FakeReader[]): void {
    for (const reader of readers) {
      this.attach(reader, false);
    }
    for (const reader of readers) {
      reader.setCardPresent(true);
    }
  }
}
