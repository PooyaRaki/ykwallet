import { fakeCard } from '#src/testing/fake-card.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { spyOn, expect, describe, test as it } from 'bun:test';
import { sendCommand } from '#src/protocol/apdu/apdu-transport.ts';
import type { ApduCommand } from '#src/protocol/apdu/apdu.types.ts';
import { READ_COMMANDS } from '#src/protocol/apdu/apdu.constants.ts';
import { fakePin, fakeBytes, fakeReaderNames } from '#src/testing/faker.ts';
import { createTransmit, connectExclusive } from '#src/device/card-channel.ts';

/**
 * Connects a fake reader backed by a fake card and creates a read-only transmit for it.
 *
 * @returns {Promise<{ transmit: ReturnType<typeof createTransmit>; headers: string[] }>} The transmit and the headers
 * of the APDUs that reached the card.
 */
async function readOnlyChannel(): Promise<{ transmit: ReturnType<typeof createTransmit>; headers: string[] }> {
  const card = fakeCard();
  const reader = new FakeReader(fakeReaderNames(1)[0] ?? '', { card });
  const protocol = await connectExclusive(reader);
  return { transmit: createTransmit(reader, protocol, READ_COMMANDS), headers: card.headers };
}

describe('createTransmit allowlist', () => {
  it('rejects an APDU outside the allowlist without transmitting it', async () => {
    const { transmit, headers } = await readOnlyChannel();
    const apdu = Buffer.concat([hexBytes('00 2A 9E 9A 20'), fakeBytes(32)]);
    await expect(transmit(apdu)).rejects.toThrow('APDU not allowed: CLA=00 INS=2A P1=9E P2=9A');
    expect(headers).toEqual([]);
  });

  it('passes an allowed APDU to the reader', async () => {
    const { transmit, headers } = await readOnlyChannel();
    expect((await transmit(hexBytes('00 F1 00 00'))).subarray(-2)).toEqual(hexBytes('90 00'));
    expect(headers).toEqual(['00F10000']);
  });

  it('zeroes a sensitive APDU that the allowlist rejects', async () => {
    const { transmit, headers } = await readOnlyChannel();
    const pin = Buffer.from(fakePin());
    const verify: ApduCommand = { ins: 0x20, params: [0x00, 0x81], data: pin, description: 'PIN', sensitive: true };
    const zeroFills: { before: Buffer; after: Buffer }[] = [];
    const originalFill = Buffer.prototype.fill;
    const fill = spyOn(Buffer.prototype, 'fill').mockImplementation(function (
      this: Buffer,
      ...args: Parameters<Buffer['fill']>
    ) {
      const before = Buffer.from(this);
      const result = originalFill.apply(this, args);
      zeroFills.push({ before, after: Buffer.from(this) });
      return result;
    });
    try {
      await expect(sendCommand(transmit, verify)).rejects.toThrow('INS=20 P1=00 P2=81');
    } finally {
      fill.mockRestore();
    }
    expect(headers).toEqual([]);
    const rejected = Buffer.concat([hexBytes('00 20 00 81'), Buffer.from([pin.length]), pin]);
    const zeroed = zeroFills.find(({ before }) => before.equals(rejected));
    expect(zeroed?.after).toEqual(Buffer.alloc(rejected.length));
  });
});
