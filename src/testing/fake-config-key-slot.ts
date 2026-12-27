import { fakeSerial } from '#src/testing/faker.ts';
import type { ConfigKeySlot } from '#src/core/config/config.types.ts';

/** The configuration key of one in-memory, unlocked card: records every read and write, and answers as scripted. */
export class FakeConfigKeySlot implements ConfigKeySlot {
  /** Serial of the card. */
  readonly serial: string;
  /** How often DO 0103 was read. */
  reads = 0;
  /** Every record written to DO 0103, copied, in order. */
  readonly writes: Buffer[] = [];
  /** What the person answers when DO 0103 already holds something. */
  replace: boolean;
  /** What the person answers when the card holds no key for the file on the disk. */
  startOver: boolean;
  private record: Buffer;

  /**
   * Creates the slot.
   *
   * @param {Partial<Pick<FakeConfigKeySlot, 'serial' | 'replace' | 'startOver'>>} [script] - The card's serial and the
   * answers; by default a random serial, and yes.
   * @param {Buffer} [record] - What DO 0103 holds at first; empty by default.
   */
  constructor(script?: Partial<Pick<FakeConfigKeySlot, 'serial' | 'replace' | 'startOver'>>, record?: Buffer) {
    this.serial = script?.serial ?? fakeSerial();
    this.replace = script?.replace ?? true;
    this.startOver = script?.startOver ?? true;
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
   * Reads DO 0103, counting it.
   *
   * @returns {Promise<Buffer>} A copy of the data object.
   */
  read(): Promise<Buffer> {
    this.reads += 1;
    return Promise.resolve(this.held());
  }

  /**
   * Replaces DO 0103.
   *
   * @param {Buffer} record - The new content, copied.
   */
  async write(record: Buffer): Promise<void> {
    await Promise.resolve();
    this.record = Buffer.from(record);
    this.writes.push(Buffer.from(record));
  }

  /**
   * Answers the replace question as scripted.
   *
   * @returns {Promise<boolean>} The answer.
   */
  confirmReplace(): Promise<boolean> {
    return Promise.resolve(this.replace);
  }

  /**
   * Answers the start-over question as scripted.
   *
   * @returns {Promise<boolean>} The answer.
   */
  confirmStartOver(): Promise<boolean> {
    return Promise.resolve(this.startOver);
  }
}
