import { describe, expect, test as it } from 'bun:test';
import type { ApduCommand, Transmit } from '../types/apdu.types.ts';
import { MAX_CHAINED_RESPONSES, MAX_TOTAL_RESPONSE_BYTES } from './apdu.constants.ts';
import { sendCommand } from './apdu.transport.ts';

function hex(value: string): Buffer {
  return Buffer.from(value.replaceAll(' ', ''), 'hex');
}

const command: ApduCommand = { ins: 0xca, params: [0x00, 0x6e], data: Buffer.alloc(0), description: 'TEST' };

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
  it('encodes a command without Le and returns the data', async () => {
    const { transmit, sent } = scripted([hex('AA BB 90 00')]);
    expect(await sendCommand(transmit, command)).toEqual(hex('AA BB'));
    expect(sent[0]).toEqual(hex('00 CA 00 6E 00'));
  });

  it('appends Le when a response is expected and includes data', async () => {
    const { transmit, sent } = scripted([hex('90 00')]);
    await sendCommand(transmit, { ...command, data: hex('01 02'), expectResponse: true });
    expect(sent[0]).toEqual(hex('00 CA 00 6E 02 01 02 00'));
  });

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
