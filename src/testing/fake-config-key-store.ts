import { fakeSerial } from '#src/testing/faker.ts';
import type { ConfigKeySlot, ConfigKeyStore, EncryptionAnswer } from '#src/core/config/config.types.ts';

/**
 * A configuration key store over one in-memory card: records every session and write, and answers as scripted. It
 * ignores the prompt context, so it stands in for any.
 */
export class FakeConfigKeyStore<Context = undefined> implements ConfigKeyStore<Context> {
  /** Serial of the card. */
  readonly serial: string;
  /** How many card sessions were opened (one PIN entry each). */
  opens = 0;
  /** Every record written to DO 0103, copied, in order. */
  readonly writes: Buffer[] = [];
  /** How many times the person was asked whether to encrypt. */
  offers = 0;
  /** What the person answers to the offer to encrypt; `undefined` acts as no terminal. */
  answer: EncryptionAnswer | undefined;
  /** What the person answers when DO 0103 already holds something. */
  replace: boolean;
  private record: Buffer;

  /**
   * Creates the store.
   *
   * @param {Partial<Pick<FakeConfigKeyStore, 'serial' | 'answer' | 'replace'>>} [script] - The card's serial and the
   * answers; by default a random serial, no terminal to offer on, and yes to replacing.
   * @param {Buffer} [record] - What DO 0103 holds at first; empty by default.
   */
  constructor(script?: Partial<Pick<FakeConfigKeyStore, 'serial' | 'answer' | 'replace'>>, record?: Buffer) {
    this.serial = script?.serial ?? fakeSerial();
    this.answer = script?.answer;
    this.replace = script?.replace ?? true;
    this.record = Buffer.from(record ?? Buffer.alloc(0));
  }

  /**
   * What DO 0103 holds now.
   *
   * @returns {Buffer} A copy of the data object.
   */
  held(): Buffer {
    return Buffer.from(this.record);
  }

  /**
   * Opens the card if `serial` is its own (or undefined), counting the session.
   *
   * @param {string | undefined} serial - The card asked for.
   * @param {Context | undefined} _context - Unused: there is no terminal.
   * @param {(slot: ConfigKeySlot) => Promise<T>} work - What to do with the slot.
   *
   * @returns {Promise<T>} What `work` returns.
   * @throws {Error} If another serial is asked for.
   */
  async open<T>(
    serial: string | undefined,
    _context: Context | undefined,
    work: (slot: ConfigKeySlot) => Promise<T>,
  ): Promise<T> {
    if (serial !== undefined && serial !== this.serial) {
      throw new Error(`no card ${serial}`);
    }
    this.opens += 1;
    return await work({
      serial: this.serial,
      read: (): Promise<Buffer> => Promise.resolve(Buffer.from(this.record)),
      write: (record: Buffer): Promise<void> => {
        this.record = Buffer.from(record);
        this.writes.push(Buffer.from(record));
        return Promise.resolve();
      },
      confirmReplace: (): Promise<boolean> => Promise.resolve(this.replace),
    });
  }

  /**
   * Answers the offer to encrypt as scripted, counting it.
   *
   * @returns {Promise<EncryptionAnswer | undefined>} The scripted answer.
   */
  offerEncryption(): Promise<EncryptionAnswer | undefined> {
    this.offers += 1;
    return Promise.resolve(this.answer);
  }
}
