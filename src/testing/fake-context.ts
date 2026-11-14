// Test double for a @pokusew/pcsclite context. Only imported by tests.
import { EventEmitter } from 'node:events';
import type { FakeReader } from './fake-reader.ts';
import type { PcscContext } from '../types/yubikey.types.ts';

/** A fake PC/SC context. */
export class FakeContext extends EventEmitter implements PcscContext {
  /** Number of times close was called. */
  closeCount = 0;

  /** Fake close. */
  close(): void {
    this.closeCount += 1;
  }

  /**
   * Announces a reader, optionally with a card present right away.
   *
   * @param reader - Reader to announce.
   * @param present - Whether to emit a card-present status.
   */
  attach(reader: FakeReader, present = true): void {
    this.emit('reader', reader);
    if (present) {
      reader.setCardPresent(true);
    }
  }
}
