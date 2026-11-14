import { describe, expect, test as it } from 'bun:test';
import type { ApduCommand, Transmit } from '../types/apdu.types.ts';
import { MAX_CHAINED_RESPONSES, MAX_TOTAL_RESPONSE_BYTES } from './apdu.constants.ts';
import { sendCommand } from './apdu.transport.ts';

function hex(value: string): Buffer {
  return Buffer.from(value.replaceAll(' ', ''), 'hex');
}

const command: ApduCommand = { ins: 0xca, params: [0x00, 0x4f], data: Buffer.alloc(0), description: 'TEST' };

/** Builds a transmit that replays canned responses and records every APDU. */
function scripted(responses: readonly Buffer[]): { transmit: Transmit; sent: Buffer[] } {
  const sent: Buffer[] = [];
  const queue = [...responses];
  const transmit: Transmit = (apdu) => {
    sent.push(apdu);
    const next = queue.shift();
    return next === undefined ? Promise.reject(new Error('no more responses')) : Promise.resolve(next);
  };
  return { transmit, sent };
}

describe('sendCommand', () => {
  it('encodes case 1 (no data, no Le) as the bare header and returns the data', async () => {
    const { transmit, sent } = scripted([hex('AA BB 90 00')]);
    expect(await sendCommand(transmit, command)).toEqual(hex('AA BB'));
    expect(sent[0]).toEqual(hex('00 CA 00 4F'));
  });

  it('encodes case 2 (no data, Le) without an Lc byte', async () => {
    const { transmit, sent } = scripted([hex('90 00')]);
    await sendCommand(transmit, { ...command, expectResponse: true });
    expect(sent[0]).toEqual(hex('00 CA 00 4F 00'));
  });

  it('encodes case 3 (data, no Le) with Lc', async () => {
    const { transmit, sent } = scripted([hex('90 00')]);
    await sendCommand(transmit, { ...command, data: hex('01 02') });
    expect(sent[0]).toEqual(hex('00 CA 00 4F 02 01 02'));
  });

  it('encodes case 4 (data and Le) with Lc and Le', async () => {
    const { transmit, sent } = scripted([hex('90 00')]);
    await sendCommand(transmit, { ...command, data: hex('01 02'), expectResponse: true });
    expect(sent[0]).toEqual(hex('00 CA 00 4F 02 01 02 00'));
  });
});

describe('sendCommand chaining and errors', () => {
  it('follows 61xx chaining with GET RESPONSE', async () => {
    const { transmit, sent } = scripted([hex('AA 61 02'), hex('BB CC 90 00')]);
    expect(await sendCommand(transmit, command)).toEqual(hex('AA BB CC'));
    expect(sent[1]).toEqual(hex('00 C0 00 00 02'));
  });

  it('throws a status error on a non-9000 status', async () => {
    const { transmit } = scripted([hex('69 82')]);
    await expect(sendCommand(transmit, command)).rejects.toThrow('TEST failed (SW=6982)');
  });

  it('rejects an invalid command', async () => {
    const { transmit } = scripted([]);
    await expect(sendCommand(transmit, { ...command, ins: 256 })).rejects.toThrow('Invalid APDU command');
  });

  it('rejects an invalid raw response', async () => {
    const { transmit } = scripted([hex('90')]);
    await expect(sendCommand(transmit, command)).rejects.toThrow('Invalid card response');
  });

  it('caps GET RESPONSE chaining when the card answers 61 00 forever', async () => {
    let calls = 0;
    const transmit: Transmit = () => {
      calls += 1;
      return Promise.resolve(hex('61 00'));
    };
    await expect(sendCommand(transmit, command)).rejects.toThrow('chain');
    expect(calls).toBe(MAX_CHAINED_RESPONSES + 1);
  });

  it('caps the total response size', async () => {
    const chunk = Buffer.concat([Buffer.alloc(256, 1), hex('61 00')]);
    const transmit: Transmit = () => Promise.resolve(chunk);
    await expect(sendCommand(transmit, command)).rejects.toThrow(String(MAX_TOTAL_RESPONSE_BYTES));
  });

  it('allows exactly the maximum number of follow-ups', async () => {
    const followUps = [...Array.from({ length: MAX_CHAINED_RESPONSES - 1 }, () => hex('AA 61 01')), hex('BB 90 00')];
    const { transmit } = scripted([hex('61 01'), ...followUps]);
    expect((await sendCommand(transmit, command)).length).toBe(MAX_CHAINED_RESPONSES);
  });
});

const allowedHeaders: readonly (readonly [string, number, number, number])[] = [
  ['SELECT', 0xa4, 0x04, 0x00],
  ['GET DATA AID', 0xca, 0x00, 0x4f],
  ['GET DATA PW status', 0xca, 0x00, 0xc4],
  ['GET DATA UIF sig', 0xca, 0x00, 0xd6],
  ['GET DATA KDF-DO', 0xca, 0x00, 0xf9],
  ['GET VERSION', 0xf1, 0x00, 0x00],
  ['READ PUBLIC KEY', 0x47, 0x81, 0x00],
  ['VERIFY PW1', 0x20, 0x00, 0x81],
  ['PSO:CDS', 0x2a, 0x9e, 0x9a],
  ['GET RESPONSE', 0xc0, 0x00, 0x00],
];

describe('APDU allowlist', () => {
  it.each(allowedHeaders)('allows %s', async (_name, ins, p1, p2) => {
    const { transmit, sent } = scripted([hex('90 00')]);
    await sendCommand(transmit, { ...command, ins, params: [p1, p2] });
    expect(sent).toHaveLength(1);
  });

  it.each([
    { name: 'GENERATE KEY', ins: 0x47, params: [0x80, 0x00], named: 'INS=47 P1=80 P2=00' },
    { name: 'PUT DATA', ins: 0xdb, params: [0x3f, 0xff], named: 'INS=DB P1=3F P2=FF' },
    { name: 'GET DATA of another DO', ins: 0xca, params: [0x00, 0x6e], named: 'INS=CA P1=00 P2=6E' },
    { name: 'VERIFY PW3', ins: 0x20, params: [0x00, 0x83], named: 'INS=20 P1=00 P2=83' },
  ] as const)('rejects $name without transmitting', async ({ ins, params, named }) => {
    const { transmit, sent } = scripted([hex('90 00')]);
    await expect(sendCommand(transmit, { ...command, ins, params })).rejects.toThrow(named);
    expect(sent).toHaveLength(0);
  });
});

describe('sensitive commands', () => {
  const verify: ApduCommand = { ins: 0x20, params: [0x00, 0x81], data: hex('31 32 33 34 35 36'), description: 'PIN' };

  it('zeroes the transmitted APDU after a successful exchange', async () => {
    const { transmit, sent } = scripted([hex('90 00')]);
    await sendCommand(transmit, { ...verify, sensitive: true });
    expect(sent[0]?.length).toBe(11);
    expect(sent[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('zeroes the transmitted APDU when the card rejects it', async () => {
    const { transmit, sent } = scripted([hex('63 C2')]);
    await expect(sendCommand(transmit, { ...verify, sensitive: true })).rejects.toThrow('63C2');
    expect(sent[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('zeroes the transmitted APDU when transmit throws', async () => {
    const { transmit, sent } = scripted([]);
    await expect(sendCommand(transmit, { ...verify, sensitive: true })).rejects.toThrow('no more responses');
    expect(sent[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('leaves non-sensitive APDUs untouched', async () => {
    const { transmit, sent } = scripted([hex('90 00')]);
    await sendCommand(transmit, verify);
    expect(sent[0]).toEqual(hex('00 20 00 81 06 31 32 33 34 35 36'));
  });
});
