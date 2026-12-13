import { SAFE_MESSAGES } from '#src/modules/safe/sign/safe/safe.messages.ts';

/** Reads a packed payload front to back, refusing any read past its end. */
export class PackedReader {
  private readonly bytes: Uint8Array;
  private offset = 0;

  /**
   * Starts reading at the first byte.
   *
   * @param {Uint8Array} bytes - The packed payload.
   */
  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
  }

  /**
   * Tells whether bytes remain.
   *
   * @returns {boolean} `true` until the payload is consumed.
   */
  hasMore(): boolean {
    return this.offset < this.bytes.length;
  }

  /**
   * Takes the next bytes.
   *
   * @param {bigint | number} length - Number of bytes to take.
   *
   * @returns {Uint8Array} A view of the bytes taken.
   * @throws {Error} If fewer bytes remain.
   */
  take(length: bigint | number): Uint8Array {
    if (BigInt(length) > BigInt(this.bytes.length - this.offset)) {
      throw new Error(SAFE_MESSAGES.malformedMultiSend);
    }
    const start = this.offset;
    this.offset += Number(length);
    return this.bytes.subarray(start, this.offset);
  }
}
