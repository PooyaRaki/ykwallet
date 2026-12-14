import { getAddress, zeroAddress } from 'viem';
import { expect, describe, test as it } from 'vitest';
import { parseWith } from '#src/shared/validation/validation.ts';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { safeTransactionSchema } from '#src/modules/safe/tx/tx.schemas.ts';
import { fakeHash, fakeUint, fakeSafeTxFixture } from '#src/testing/faker.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

/**
 * Validates a transaction JSON object.
 *
 * @param {unknown} json - The parsed JSON.
 *
 * @returns {ReturnType<typeof safeTransactionSchema.parse>} The validated transaction.
 */
function parse(json: unknown): ReturnType<typeof safeTransactionSchema.parse> {
  return parseWith(safeTransactionSchema, json, 'transaction');
}

/** The checksummed fixture Safe with its first lower-case letter upper-cased, which breaks the checksum. */
const badChecksum = fixture.safeAddress.replace(/[a-f]/u, (letter) => letter.toUpperCase());

describe('safeTransactionSchema accepts', () => {
  it('a complete transaction, turning numbers into bigints and addresses into their checksummed form', () => {
    const value = fakeUint(2n ** 256n - 1n);
    expect(parse(transactionJson(fixture, { to: fixture.tokenAddress.toLowerCase(), value }))).toStrictEqual({
      safeAddress: fixture.safeAddress,
      chainId: 1,
      safeVersion: '1.4.1',
      to: fixture.tokenAddress,
      value: BigInt(value),
      data: fixture.transferData,
      operation: 0,
      safeTxGas: 0n,
      baseGas: 0n,
      gasPrice: 0n,
      gasToken: zeroAddress,
      refundReceiver: zeroAddress,
      nonce: BigInt(fixture.nonce),
    });
  });

  it.each(['1.3.0', '1.4.1', '1.5.0'])('Safe version %s', (safeVersion) => {
    expect(parse(transactionJson(fixture, { safeVersion })).safeVersion).toBe(safeVersion);
  });

  it('empty data, DELEGATECALL, upper-case hex data and a safeTxHash (lower-cased)', () => {
    const hash = fakeHash();
    const data = fakeHash();
    /**
     * Upper-cases the digits of a hex string.
     *
     * @param {string} hex - A `0x`-prefixed hex string.
     *
     * @returns {string} The same value with upper-case digits.
     */
    function upperCase(hex: string): string {
      return `0x${hex.slice(2).toUpperCase()}`;
    }
    const parsed = parse(
      transactionJson(fixture, { data: upperCase(data), operation: 1, safeTxHash: upperCase(hash) }),
    );
    expect(parsed.data).toBe(data);
    expect(parsed.operation).toBe(1);
    expect(parsed.safeTxHash).toBe(hash);
    expect(parse(transactionJson(fixture, { data: '0x' })).data).toBe('0x');
  });

  it('2^256 - 1 in every number field', () => {
    const max = (2n ** 256n - 1n).toString();
    const parsed = parse(
      transactionJson(fixture, {
        value: max,
        safeTxGas: max,
        baseGas: max,
        gasPrice: max,
        nonce: max,
        chainId: 2 ** 53 - 1,
      }),
    );
    expect(parsed.value).toBe(2n ** 256n - 1n);
    expect(parsed.nonce).toBe(2n ** 256n - 1n);
  });
});

describe('safeTransactionSchema rejects', () => {
  it.each([
    ['an address with a bad checksum', { safeAddress: badChecksum }, 'safeAddress'],
    ['a short address', { to: '0x1234' }, 'to'],
    ['a non-address gasToken', { gasToken: 'eth' }, 'gasToken'],
    ['a mixed-case refundReceiver with a bad checksum', { refundReceiver: badChecksum }, 'refundReceiver'],
    ['chain id 0', { chainId: 0 }, 'chainId'],
    ['a negative chain id', { chainId: -1 }, 'chainId'],
    ['a fractional chain id', { chainId: 1.5 }, 'chainId'],
    ['a string chain id', { chainId: '1' }, 'chainId'],
    ['an unsafe integer chain id', { chainId: 2 ** 53 }, 'chainId'],
    ['Safe version 1.2.0', { safeVersion: '1.2.0' }, 'safeVersion'],
    ['Safe version 1.1.1', { safeVersion: '1.1.1' }, 'safeVersion'],
    ['a value with a leading zero', { value: '01' }, 'value'],
    ['a negative value', { value: '-1' }, 'value'],
    ['a decimal point', { value: '1.0' }, 'value'],
    ['an exponent', { value: '1e18' }, 'value'],
    ['a hex number', { nonce: '0x1' }, 'nonce'],
    ['a JSON number for a decimal string field', { nonce: 7 }, 'nonce'],
    ['whitespace', { baseGas: ' 1' }, 'baseGas'],
    ['2^256', { gasPrice: (2n ** 256n).toString() }, 'gasPrice'],
    ['a 79-digit number', { safeTxGas: '1'.repeat(79) }, 'safeTxGas'],
    ['odd-length data', { data: '0xabc' }, 'data'],
    ['non-hex data', { data: '0xzz' }, 'data'],
    ['data without 0x', { data: 'abcd' }, 'data'],
    ['operation 2', { operation: 2 }, 'operation'],
    ['a string operation', { operation: '0' }, 'operation'],
    ['a short safeTxHash', { safeTxHash: '0x1234' }, 'safeTxHash'],
  ])('%s', (_name, override, field) => {
    expect(() => parse(transactionJson(fixture, override))).toThrow(field);
  });

  it('unknown keys', () => {
    expect(() => parse(transactionJson(fixture, { signatures: '0x' }))).toThrow('signatures');
  });

  it('a missing field', () => {
    const { nonce: _nonce, ...withoutNonce } = transactionJson(fixture);
    expect(() => parse(withoutNonce)).toThrow('nonce');
  });

  it.each([[null], [[]], ['tx'], [1]])('a non-object (%p)', (json: unknown) => {
    expect(() => parse(json)).toThrow('Invalid transaction');
  });

  it('upper-case-only addresses that are not checksummed', () => {
    expect(() =>
      parse(transactionJson(fixture, { to: getAddress(fixture.tokenAddress).toUpperCase().replace('0X', '0x') })),
    ).toThrow('to');
  });
});
