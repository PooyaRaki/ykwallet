import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { getAddress, zeroAddress, type Address } from 'viem';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { MULTISEND_DEPLOYMENTS } from '#src/modules/safe/sign/safe/safe.constants.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';
import { fakeAddress, fakeSafeTxFixture, fakeMultiSendAddress } from '#src/testing/faker.ts';
import { multiSendData, packMultiSend, transactionJson } from '#src/testing/safe-tx-fixture.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

/**
 * Parses a transaction made from the fixture with some fields replaced.
 *
 * @param {Record<string, unknown>} overrides - Fields to replace.
 *
 * @returns {ReturnType<typeof parseSigningRequest>} The signing request.
 */
function parse(overrides: Record<string, unknown>): ReturnType<typeof parseSigningRequest> {
  return parseSigningRequest(JSON.stringify(transactionJson(fixture, overrides)));
}

/**
 * MultiSend calldata for a batch of plain calls to random addresses.
 *
 * @returns {`0x${string}`} The `multiSend(bytes)` calldata.
 */
function batchOfCalls(): `0x${string}` {
  const count = faker.number.int({ min: 1, max: 4 });
  const transactions = faker.helpers.multiple(
    () => ({ operation: 0, to: fakeAddress(), value: faker.number.bigInt({ max: 10n ** 18n }), data: '0x' }) as const,
    { count },
  );
  return multiSendData(packMultiSend(transactions));
}

const DEPLOYMENT_ADDRESSES: readonly Address[] = [...MULTISEND_DEPLOYMENTS.keys()].map((address) =>
  getAddress(address),
);

describe('parseSigningRequest DELEGATECALL policy', () => {
  it('refuses a DELEGATECALL to a contract that is not a canonical MultiSend, whatever its calldata decodes to', () => {
    const to = fakeAddress();
    expect(() => parse({ operation: 1, to, data: fixture.transferData })).toThrow(
      `DELEGATECALL to ${to} refused: only the canonical Safe MultiSend and MultiSendCallOnly contracts may be ` +
        "DELEGATECALLed, because the target's code runs as the Safe and can take it over",
    );
  });

  it.each(['0x', fixture.transferData])(
    'refuses a DELEGATECALL to a canonical MultiSend with the calldata %s',
    (data) => {
      const to = fakeMultiSendAddress();
      expect(() => parse({ operation: 1, to, data })).toThrow(
        `DELEGATECALL to ${to} refused: its calldata is not a canonical multiSend call`,
      );
    },
  );

  it('refuses a MultiSend batch with a DELEGATECALL inside it, even to another canonical MultiSend', () => {
    const inner = faker.helpers.arrayElement([fakeAddress(), fakeMultiSendAddress()]);
    const payload = packMultiSend([
      { operation: 0, to: fixture.recipient, value: 0n, data: '0x' },
      { operation: 1, to: inner, value: 0n, data: '0x' },
    ]);
    expect(() => parse({ operation: 1, to: fakeMultiSendAddress(), data: multiSendData(payload) })).toThrow(
      `MultiSend #2 is a DELEGATECALL to ${inner}; refused, because its code would run as the Safe`,
    );
  });

  it.each(DEPLOYMENT_ADDRESSES)('accepts and decodes a batch of calls DELEGATECALLed to %s', (to) => {
    const request = parse({ operation: 1, to, data: batchOfCalls() });
    expect(request.call.kind).toBe('multiSend');
  });

  it('matches a canonical MultiSend address in any letter case', () => {
    const to = fakeMultiSendAddress().toLowerCase();
    expect(parse({ operation: 1, to, data: batchOfCalls() }).call.kind).toBe('multiSend');
  });

  it.each([
    ['a canonical MultiSend', fakeMultiSendAddress()],
    ['any other contract', fakeAddress()],
    ['the zero address', zeroAddress],
  ])('does not decode multiSend calldata sent by CALL to %s, since the Safe does not run it', (_name, to) => {
    const { call } = parse({ operation: 0, to, data: batchOfCalls() });
    expect(call).toStrictEqual({
      kind: 'unknown',
      selector: '0x8d80ff0a',
      reason: 'multiSend only runs as the Safe through a DELEGATECALL to a canonical MultiSend',
    });
  });

  it('still accepts a plain CALL to any contract', () => {
    expect(parse({ operation: 0, to: fakeAddress(), data: fixture.transferData }).call.kind).toBe('function');
  });
});

describe('MULTISEND_DEPLOYMENTS', () => {
  it('lists the 12 published MultiSend and MultiSendCallOnly deployments, keyed in lower case', () => {
    expect(MULTISEND_DEPLOYMENTS.size).toBe(12);
    for (const address of MULTISEND_DEPLOYMENTS.keys()) {
      expect(address).toBe(address.toLowerCase());
    }
  });

  it('marks only the 1.5.0 contracts as sending a zero target to the Safe, as their source does', () => {
    const defaulting = [...MULTISEND_DEPLOYMENTS.values()].filter((deployment) => deployment.defaultsZeroToSelf);
    expect(new Set(defaulting.map((deployment) => deployment.label))).toStrictEqual(
      new Set(['Safe MultiSend 1.5.0', 'Safe MultiSendCallOnly 1.5.0']),
    );
    expect(defaulting).toHaveLength(2);
  });
});
