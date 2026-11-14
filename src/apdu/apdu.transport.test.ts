import { describe, expect, test as it, spyOn } from 'bun:test';
import type { ApduCommand, Transmit } from '#src/types/apdu.types.ts';
import { MAX_CHAINED_RESPONSES, MAX_TOTAL_RESPONSE_BYTES } from '#src/apdu/apdu.constants.ts';
import { sendCommand } from '#src/apdu/apdu.transport.ts';
import { fakeBytes, fakePin } from '#src/testing/faker.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';

const command: ApduCommand = { ins: 0xca, params: [0x00, 0x4f], data: Buffer.alloc(0), description: 'TEST' };

/**
 * Builds a transmit that replays canned responses and records every APDU.
 *
 * @param {readonly Buffer[]} responses - Raw responses, returned in order.
 *
 * @returns {{ transmit: Transmit; sent: Buffer[] }} The transmit function and the APDUs it received.
 */
function scripted(responses: readonly Buffer[]): { transmit: Transmit; sent: Buffer[] } {
  const sent: Buffer[] = [];
  const queue = [...responses];
  /**
   * Records the APDU and returns the next canned response.
   *
   * @param {Buffer} apdu - The command APDU.
   *
   * @returns {Promise<Buffer>} The next response; rejects once they run out.
   */
  const transmit: Transmit = (apdu) => {
    sent.push(apdu);
    const next = queue.shift();
    return next === undefined ? Promise.reject(new Error('no more responses')) : Promise.resolve(next);
  };
  return { transmit, sent };
}

describe('sendCommand', () => {
  it('encodes case 1 (no data, no Le) as the bare header and returns the data', async () => {
    const data = fakeBytes(2);
    const { transmit, sent } = scripted([Buffer.concat([data, hexBytes('90 00')])]);
    expect(await sendCommand(transmit, command)).toEqual(data);
    expect(sent[0]).toEqual(hexBytes('00 CA 00 4F'));
  });

  it('encodes case 2 (no data, Le) without an Lc byte', async () => {
    const { transmit, sent } = scripted([hexBytes('90 00')]);
    await sendCommand(transmit, { ...command, expectResponse: true });
    expect(sent[0]).toEqual(hexBytes('00 CA 00 4F 00'));
  });

  it('encodes case 3 (data, no Le) with Lc', async () => {
    const { transmit, sent } = scripted([hexBytes('90 00')]);
    await sendCommand(transmit, { ...command, data: hexBytes('01 02') });
    expect(sent[0]).toEqual(hexBytes('00 CA 00 4F 02 01 02'));
  });

  it('encodes case 4 (data and Le) with Lc and Le', async () => {
    const { transmit, sent } = scripted([hexBytes('90 00')]);
    await sendCommand(transmit, { ...command, data: hexBytes('01 02'), expectResponse: true });
    expect(sent[0]).toEqual(hexBytes('00 CA 00 4F 02 01 02 00'));
  });
});

describe('sendCommand chaining and errors', () => {
  it('follows 61xx chaining with GET RESPONSE', async () => {
    const { transmit, sent } = scripted([hexBytes('AA 61 02'), hexBytes('BB CC 90 00')]);
    expect(await sendCommand(transmit, command)).toEqual(hexBytes('AA BB CC'));
    expect(sent[1]).toEqual(hexBytes('00 C0 00 00 02'));
  });

  it('throws a status error on a non-9000 status', async () => {
    const { transmit } = scripted([hexBytes('69 82')]);
    await expect(sendCommand(transmit, command)).rejects.toThrow('TEST failed (SW=6982)');
  });

  it('rejects an invalid command', async () => {
    const { transmit } = scripted([]);
    await expect(sendCommand(transmit, { ...command, ins: 256 })).rejects.toThrow('Invalid APDU command');
  });

  it('rejects an invalid raw response', async () => {
    const { transmit } = scripted([hexBytes('90')]);
    await expect(sendCommand(transmit, command)).rejects.toThrow('Invalid card response');
  });

  it('caps GET RESPONSE chaining when the card answers 61 00 forever', async () => {
    let calls = 0;
    /**
     * Counts the call and asks for a GET RESPONSE again.
     *
     * @returns {Promise<Buffer>} Always `61 00`.
     */
    const transmit: Transmit = () => {
      calls += 1;
      return Promise.resolve(hexBytes('61 00'));
    };
    await expect(sendCommand(transmit, command)).rejects.toThrow('chain');
    expect(calls).toBe(MAX_CHAINED_RESPONSES + 1);
  });

  it('caps the total response size', async () => {
    const chunk = Buffer.concat([Buffer.alloc(256, 1), hexBytes('61 00')]);
    /**
     * Returns a full chunk that announces more data.
     *
     * @returns {Promise<Buffer>} Always `chunk`.
     */
    const transmit: Transmit = () => Promise.resolve(chunk);
    await expect(sendCommand(transmit, command)).rejects.toThrow(String(MAX_TOTAL_RESPONSE_BYTES));
  });

  it('allows exactly the maximum number of follow-ups', async () => {
    const followUps = [
      ...Array.from({ length: MAX_CHAINED_RESPONSES - 1 }, () => hexBytes('AA 61 01')),
      hexBytes('BB 90 00'),
    ];
    const { transmit } = scripted([hexBytes('61 01'), ...followUps]);
    expect((await sendCommand(transmit, command)).length).toBe(MAX_CHAINED_RESPONSES);
  });
});

const allowedCommands: readonly { name: string; ins: number; params: readonly [number, number]; data?: string }[] = [
  { name: 'SELECT', ins: 0xa4, params: [0x04, 0x00], data: 'D2 76 00 01 24 01' },
  { name: 'GET DATA AID', ins: 0xca, params: [0x00, 0x4f] },
  { name: 'GET DATA PW status', ins: 0xca, params: [0x00, 0xc4] },
  { name: 'GET DATA UIF sig', ins: 0xca, params: [0x00, 0xd6] },
  { name: 'GET DATA KDF-DO', ins: 0xca, params: [0x00, 0xf9] },
  { name: 'GET VERSION', ins: 0xf1, params: [0x00, 0x00] },
  { name: 'READ PUBLIC KEY', ins: 0x47, params: [0x81, 0x00], data: 'B6 00' },
  { name: 'VERIFY PW1', ins: 0x20, params: [0x00, 0x81] },
  { name: 'PSO:CDS', ins: 0x2a, params: [0x9e, 0x9a] },
  { name: 'GET RESPONSE', ins: 0xc0, params: [0x00, 0x00] },
];

describe('APDU allowlist', () => {
  it.each(allowedCommands)('allows $name', async ({ ins, params, data = '' }) => {
    const { transmit, sent } = scripted([hexBytes('90 00')]);
    await sendCommand(transmit, { ...command, ins, params, data: hexBytes(data) });
    expect(sent).toHaveLength(1);
  });

  it.each([
    { name: 'GENERATE KEY', ins: 0x47, params: [0x80, 0x00], named: 'INS=47 P1=80 P2=00' },
    { name: 'PUT DATA', ins: 0xdb, params: [0x3f, 0xff], named: 'INS=DB P1=3F P2=FF' },
    { name: 'GET DATA of another DO', ins: 0xca, params: [0x00, 0x6e], named: 'INS=CA P1=00 P2=6E' },
    { name: 'VERIFY PW3', ins: 0x20, params: [0x00, 0x83], named: 'INS=20 P1=00 P2=83' },
    { name: 'SELECT of another AID', ins: 0xa4, params: [0x04, 0x00], data: 'A0 00 00 03 08', named: 'INS=A4' },
    { name: 'READ PUBLIC KEY of another key', ins: 0x47, params: [0x81, 0x00], data: 'B8 00', named: 'INS=47' },
  ] as const)('rejects $name without transmitting', async ({ ins, params, named, ...rest }) => {
    const { transmit, sent } = scripted([hexBytes('90 00')]);
    const data = hexBytes('data' in rest ? rest.data : '');
    await expect(sendCommand(transmit, { ...command, ins, params, data })).rejects.toThrow(named);
    expect(sent).toHaveLength(0);
  });
});

describe('sensitive commands', () => {
  const pin = Buffer.from(fakePin());
  const verify: ApduCommand = { ins: 0x20, params: [0x00, 0x81], data: pin, description: 'PIN' };
  const apduLength = 5 + pin.length;

  it('zeroes the transmitted APDU after a successful exchange', async () => {
    const { transmit, sent } = scripted([hexBytes('90 00')]);
    await sendCommand(transmit, { ...verify, sensitive: true });
    expect(sent[0]?.length).toBe(apduLength);
    expect(sent[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('zeroes the transmitted APDU when the card rejects it', async () => {
    const { transmit, sent } = scripted([hexBytes('63 C2')]);
    await expect(sendCommand(transmit, { ...verify, sensitive: true })).rejects.toThrow('63C2');
    expect(sent[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('zeroes the transmitted APDU when transmit throws', async () => {
    const { transmit, sent } = scripted([]);
    await expect(sendCommand(transmit, { ...verify, sensitive: true })).rejects.toThrow('no more responses');
    expect(sent[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('zeroes a sensitive APDU that the allowlist rejects (nothing is transmitted)', async () => {
    const { transmit, sent } = scripted([hexBytes('90 00')]);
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
      await expect(sendCommand(transmit, { ...verify, params: [0x00, 0x83], sensitive: true })).rejects.toThrow(
        'INS=20 P1=00 P2=83',
      );
    } finally {
      fill.mockRestore();
    }
    expect(sent).toHaveLength(0);
    const rejected = Buffer.concat([hexBytes('00 20 00 83'), Buffer.from([pin.length]), pin]);
    const zeroed = zeroFills.find(({ before }) => before.equals(rejected));
    expect(zeroed?.after).toEqual(Buffer.alloc(apduLength));
  });

  it('leaves non-sensitive APDUs untouched', async () => {
    const { transmit, sent } = scripted([hexBytes('90 00')]);
    await sendCommand(transmit, verify);
    expect(sent[0]).toEqual(Buffer.concat([hexBytes('00 20 00 81'), Buffer.from([pin.length]), pin]));
  });
});
