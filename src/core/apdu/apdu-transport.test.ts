import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { fakePin, fakeBytes } from '#src/testing/faker.ts';
import { sendCommand } from '#src/core/apdu/apdu-transport.ts';
import type { Transmit, ApduCommand } from '#src/core/apdu/apdu.types.ts';
import { MAX_CHAINED_RESPONSES, MAX_TOTAL_RESPONSE_BYTES } from '#src/core/apdu/apdu.constants.ts';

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
  const transmit: Transmit = (apdu: Buffer): Promise<Buffer> => {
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
    expect(await sendCommand(transmit, command)).toStrictEqual(data);
    expect(sent[0]).toStrictEqual(hexBytes('00 CA 00 4F'));
  });

  it('encodes case 2 (no data, Le) without an Lc byte', async () => {
    const { transmit, sent } = scripted([hexBytes('90 00')]);
    await sendCommand(transmit, { ...command, expectResponse: true });
    expect(sent[0]).toStrictEqual(hexBytes('00 CA 00 4F 00'));
  });

  it('encodes case 3 (data, no Le) with Lc', async () => {
    const { transmit, sent } = scripted([hexBytes('90 00')]);
    await sendCommand(transmit, { ...command, data: hexBytes('01 02') });
    expect(sent[0]).toStrictEqual(hexBytes('00 CA 00 4F 02 01 02'));
  });

  it('encodes case 4 (data and Le) with Lc and Le', async () => {
    const { transmit, sent } = scripted([hexBytes('90 00')]);
    await sendCommand(transmit, { ...command, data: hexBytes('01 02'), expectResponse: true });
    expect(sent[0]).toStrictEqual(hexBytes('00 CA 00 4F 02 01 02 00'));
  });
});

describe('sendCommand chaining and errors', () => {
  it('follows 61xx chaining with GET RESPONSE', async () => {
    const { transmit, sent } = scripted([hexBytes('AA 61 02'), hexBytes('BB CC 90 00')]);
    expect(await sendCommand(transmit, command)).toStrictEqual(hexBytes('AA BB CC'));
    expect(sent[1]).toStrictEqual(hexBytes('00 C0 00 00 02'));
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
    const transmit: Transmit = (): Promise<Buffer> => {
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
    const transmit: Transmit = (): Promise<Buffer> => Promise.resolve(chunk);
    await expect(sendCommand(transmit, command)).rejects.toThrow(String(MAX_TOTAL_RESPONSE_BYTES));
  });

  it('allows exactly the maximum number of follow-ups', async () => {
    const followUps = [
      ...Array.from({ length: MAX_CHAINED_RESPONSES - 1 }, () => hexBytes('AA 61 01')),
      hexBytes('BB 90 00'),
    ];
    const { transmit } = scripted([hexBytes('61 01'), ...followUps]);
    expect(await sendCommand(transmit, command)).toHaveLength(MAX_CHAINED_RESPONSES);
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

  it('leaves non-sensitive APDUs untouched', async () => {
    const { transmit, sent } = scripted([hexBytes('90 00')]);
    await sendCommand(transmit, verify);
    expect(sent[0]).toStrictEqual(Buffer.concat([hexBytes('00 20 00 81'), Buffer.from([pin.length]), pin]));
  });
});
