import { describe, expect, test as it } from 'bun:test';
import type { Hex } from 'viem';
import { parseMultiSendTransactions } from './multisend.ts';
import { RECIPIENT, TOKEN_ADDRESS, TRANSFER_DATA, packMultiSend } from '../testing/safe-tx-fixture.ts';

const transfer = { operation: 0, to: TOKEN_ADDRESS, value: 0n, data: TRANSFER_DATA } as const;
const payment = { operation: 1, to: RECIPIENT, value: 2n ** 255n, data: '0x' } as const;

describe('parseMultiSendTransactions', () => {
  it('decodes packed transactions in order, with checksummed addresses', () => {
    expect(parseMultiSendTransactions(packMultiSend([transfer, payment]))).toEqual([transfer, payment]);
  });

  it('accepts exactly 64 transactions', () => {
    expect(parseMultiSendTransactions(packMultiSend(Array.from({ length: 64 }, () => payment)))).toHaveLength(64);
  });

  it('refuses more than 64 transactions', () => {
    expect(() => parseMultiSendTransactions(packMultiSend(Array.from({ length: 65 }, () => payment)))).toThrow(
      'MultiSend payload has more than 64 transactions',
    );
  });
});

describe('parseMultiSendTransactions malformed payloads', () => {
  const packed = packMultiSend([transfer]);

  it('refuses an empty payload (no inner transactions)', () => {
    expect(() => parseMultiSendTransactions('0x')).toThrow('Malformed MultiSend payload');
  });

  it.each([
    ['a truncated header', packed.slice(0, 2 + 2 * 40) as Hex],
    ['truncated data', packed.slice(0, -2) as Hex],
    ['a trailing byte', `${packed}00` as Hex],
    ['trailing garbage shorter than a header', `${packed}${'00'.repeat(84)}` as Hex],
    ['an operation other than 0 or 1', `0x02${packed.slice(4)}` as Hex],
    ['a data length beyond the payload', `${packed.slice(0, 2 + 2 * 53)}${'ff'.repeat(32)}` as Hex],
  ])('refuses %s', (_name, payload) => {
    expect(() => parseMultiSendTransactions(payload)).toThrow('Malformed MultiSend payload');
  });
});
