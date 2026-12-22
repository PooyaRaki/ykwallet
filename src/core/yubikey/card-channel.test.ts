import { fakeCard } from '#src/testing/fake-card.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { vi, expect, describe, test as it } from 'vitest';
import { select } from '#src/testing/pcsc-test-helpers.ts';
import { sendCommand } from '#src/core/apdu/apdu-transport.ts';
import type { ApduCommand } from '#src/core/apdu/apdu.types.ts';
import { READ_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { createTransmit } from '#src/core/yubikey/card-channel.ts';
import { fakePin, fakeBytes, fakeReaderNames } from '#src/testing/faker.ts';

/**
 * Connects a fake reader backed by a fake card and creates a read-only transmit for it.
 *
 * @returns {Promise<{ transmit: ReturnType<typeof createTransmit>; headers: string[] }>} The transmit and the headers
 * of the APDUs that reached the card.
 */
async function readOnlyChannel(): Promise<{ transmit: ReturnType<typeof createTransmit>; headers: string[] }> {
  const card = fakeCard();
  const reader = new FakeReader(fakeReaderNames(1)[0] ?? '', { card });
  await reader.connect();
  return { transmit: createTransmit(reader, READ_COMMANDS), headers: card.headers };
}

/**
 * Runs an action while recording every `Buffer.fill`: the bytes before and after each call.
 *
 * @param {() => Promise<void>} action - What to run; the spy is restored when it settles.
 *
 * @returns {Promise<{ before: Buffer; after: Buffer }[]>} Copies of each filled buffer, before and after the fill.
 */
async function recordingFills(action: () => Promise<void>): Promise<{ before: Buffer; after: Buffer }[]> {
  const fills: { before: Buffer; after: Buffer }[] = [];
  const originalFill: Buffer['fill'] = Buffer.prototype.fill;
  const fill = vi.spyOn(Buffer.prototype, 'fill').mockImplementation(function recordingFill(
    this: Buffer,
    ...args: unknown[]
  ) {
    const before = Buffer.from(this);
    Reflect.apply(originalFill, this, args);
    fills.push({ before, after: Buffer.from(this) });
    return this;
  });
  try {
    await action();
  } finally {
    fill.mockRestore();
  }
  return fills;
}

describe('createTransmit allowlist', () => {
  it('rejects an APDU outside the allowlist without transmitting it', async () => {
    const { transmit, headers } = await readOnlyChannel();
    const apdu = Buffer.concat([hexBytes('00 2A 9E 9A 20'), fakeBytes(32)]);
    await expect(transmit(apdu)).rejects.toThrow('APDU not allowed: CLA=00 INS=2A P1=9E P2=9A');
    expect(headers).toStrictEqual([]);
  });

  it('passes an allowed APDU to the reader', async () => {
    const { transmit, headers } = await readOnlyChannel();
    expect(await select(transmit)).toBe('9000');
    expect(headers).toStrictEqual(['00A40400']);
  });

  it('zeroes a sensitive APDU that the allowlist rejects', async () => {
    const { transmit, headers } = await readOnlyChannel();
    const pin = Buffer.from(fakePin());
    const verify: ApduCommand = { ins: 0x20, params: [0x00, 0x81], data: pin, description: 'PIN', sensitive: true };
    const zeroFills = await recordingFills(async () => {
      await expect(sendCommand(transmit, verify)).rejects.toThrow('INS=20 P1=00 P2=81');
    });
    expect(headers).toStrictEqual([]);
    const rejected = Buffer.concat([hexBytes('00 20 00 81'), Buffer.from([pin.length]), pin]);
    const zeroed = zeroFills.find(({ before }) => before.equals(rejected));
    expect(zeroed?.after).toStrictEqual(Buffer.alloc(rejected.length));
  });
});
