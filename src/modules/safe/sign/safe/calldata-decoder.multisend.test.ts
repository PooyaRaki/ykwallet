import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeSafeTxFixture } from '#src/testing/faker.ts';
import { packMultiSend } from '#src/testing/safe-tx-fixture.ts';
import { size, slice, concat, type Hex, maxUint256 } from 'viem';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { parseMultiSendTransactions } from '#src/modules/safe/sign/safe/calldata-decoder.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

const transfer = { operation: 0, to: fixture.tokenAddress, value: 0n, data: fixture.transferData } as const;
const payment = {
  operation: 1,
  to: fixture.recipient,
  value: faker.number.bigInt({ min: 1n, max: maxUint256 }),
  data: '0x',
} as const;

describe('parseMultiSendTransactions', () => {
  it('decodes packed transactions in order, with checksummed addresses', () => {
    expect(parseMultiSendTransactions(packMultiSend([transfer, payment]))).toStrictEqual([transfer, payment]);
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

  const malformed: [string, Hex][] = [
    ['a truncated header', slice(packed, 0, 40)],
    ['truncated data', slice(packed, 0, size(packed) - 1)],
    ['a trailing byte', `${packed}00`],
    ['trailing garbage shorter than a header', `${packed}${'00'.repeat(84)}`],
    ['an operation other than 0 or 1', `0x02${packed.slice(4)}`],
    ['a data length beyond the payload', concat([slice(packed, 0, 53), `0x${'ff'.repeat(32)}`])],
  ];

  it.each(malformed)('refuses %s', (_name, payload) => {
    expect(() => parseMultiSendTransactions(payload)).toThrow('Malformed MultiSend payload');
  });
});
