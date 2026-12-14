import { expect, describe, test as it } from 'vitest';
import { parseWith } from '#src/shared/validation/validation.ts';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { computeSafeTxHash } from '#src/modules/safe/tx/tx-hash.ts';
import type { SafeTransaction } from '#src/modules/safe/tx/tx.types.ts';
import { safeTransactionSchema } from '#src/modules/safe/tx/tx.schemas.ts';
import { concat, toBytes, type Hex, keccak256, encodeAbiParameters } from 'viem';
import { multiSendData, transactionJson } from '#src/testing/safe-tx-fixture.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';
import { fakeHash, fakeSafeTxFixture, fakeMultiSendAddress } from '#src/testing/faker.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

/** `SafeTx` type hash as hard-coded in the Safe contracts (v1.3.0+). */
const SAFE_TX_TYPEHASH = '0xbb8310d486368db6bd6f849402fdd73ad53d316b5a4b2644ad6efe0f941286d8';
/** `EIP712Domain(uint256 chainId,address verifyingContract)` type hash as hard-coded in the Safe contracts. */
const DOMAIN_SEPARATOR_TYPEHASH = '0x47e79534a245952e8b16893a336b85a3d9ea9fa8c573f3d803afb92a79469218';

/**
 * Computes the safeTxHash the way `Safe.getTransactionHash` does, without viem's typed-data helpers:
 * keccak256(0x1901 ‖ domainSeparator ‖ keccak256(abi.encode(SAFE_TX_TYPEHASH, …, keccak256(data), …))).
 *
 * @param {SafeTransaction} tx - The validated transaction.
 *
 * @returns {Hex} The safeTxHash.
 */
function manualSafeTxHash(tx: SafeTransaction): Hex {
  const domainSeparator = keccak256(
    encodeAbiParameters(
      [{ type: 'bytes32' }, { type: 'uint256' }, { type: 'address' }],
      [DOMAIN_SEPARATOR_TYPEHASH, BigInt(tx.chainId), tx.safeAddress],
    ),
  );
  const structHash = keccak256(
    encodeAbiParameters(
      [
        { type: 'bytes32' },
        { type: 'address' },
        { type: 'uint256' },
        { type: 'bytes32' },
        { type: 'uint8' },
        { type: 'uint256' },
        { type: 'uint256' },
        { type: 'uint256' },
        { type: 'address' },
        { type: 'address' },
        { type: 'uint256' },
      ],
      [
        SAFE_TX_TYPEHASH,
        tx.to,
        tx.value,
        keccak256(tx.data),
        tx.operation,
        tx.safeTxGas,
        tx.baseGas,
        tx.gasPrice,
        tx.gasToken,
        tx.refundReceiver,
        tx.nonce,
      ],
    ),
  );
  return keccak256(concat(['0x1901', domainSeparator, structHash]));
}

/**
 * Parses a fixture transaction.
 *
 * @param {Record<string, unknown>} [overrides] - Fields to replace or add.
 *
 * @returns {SafeTransaction} The validated transaction.
 */
function transaction(overrides: Record<string, unknown> = {}): SafeTransaction {
  return parseWith(safeTransactionSchema, transactionJson(fixture, overrides), 'transaction');
}

describe('Safe transaction hash', () => {
  it('uses the type hashes hard-coded in the Safe contracts', () => {
    expect(
      keccak256(
        toBytes(
          'SafeTx(address to,uint256 value,bytes data,uint8 operation,uint256 safeTxGas,uint256 baseGas,' +
            'uint256 gasPrice,address gasToken,address refundReceiver,uint256 nonce)',
        ),
      ),
    ).toBe(SAFE_TX_TYPEHASH);
    expect(keccak256(toBytes('EIP712Domain(uint256 chainId,address verifyingContract)'))).toBe(
      DOMAIN_SEPARATOR_TYPEHASH,
    );
  });

  it.each([
    ['an ERC-20 transfer on mainnet', {}],
    ['a plain value transfer with empty data', { to: fixture.recipient, value: '1000000000000000000', data: '0x' }],
    ['a DELEGATECALL on Sepolia', { operation: 1, chainId: 11_155_111 }],
    [
      'refund parameters and large numbers',
      {
        safeTxGas: '50000',
        baseGas: '21000',
        gasPrice: '1',
        gasToken: fixture.recipient,
        refundReceiver: fixture.safeAddress,
        nonce: (2n ** 256n - 1n).toString(),
        value: (2n ** 255n).toString(),
      },
    ],
    ['Safe 1.3.0 on a large chain id', { safeVersion: '1.3.0', chainId: 2 ** 53 - 1 }],
  ])('matches an independent EIP-712 encoding for %s', (_name, overrides) => {
    const tx = transaction(overrides);
    expect(computeSafeTxHash(tx)).toBe(manualSafeTxHash(tx));
  });

  it('changes when any signed field changes', () => {
    const base = computeSafeTxHash(transaction());
    expect(computeSafeTxHash(transaction({ nonce: (BigInt(fixture.nonce) + 1n).toString() }))).not.toBe(base);
    expect(computeSafeTxHash(transaction({ chainId: 10 }))).not.toBe(base);
    expect(computeSafeTxHash(transaction({ safeAddress: fixture.recipient }))).not.toBe(base);
  });
});

describe('parseSigningRequest', () => {
  it('parses the JSON and computes the hash locally', () => {
    const request = parseSigningRequest(JSON.stringify(transactionJson(fixture)));
    expect(request.transaction).toStrictEqual(transaction());
    expect(request.hash).toBe(manualSafeTxHash(transaction()));
  });

  it('accepts a safeTxHash in the JSON that matches (in any case)', () => {
    const hash = manualSafeTxHash(transaction());
    const json = JSON.stringify(transactionJson(fixture, { safeTxHash: hash.toUpperCase().replace('0X', '0x') }));
    expect(parseSigningRequest(json).hash).toBe(hash);
  });

  it('aborts when the safeTxHash in the JSON differs from the computed one', () => {
    const claimed = fakeHash();
    const json = JSON.stringify(transactionJson(fixture, { safeTxHash: claimed }));
    expect(() => parseSigningRequest(json)).toThrow(
      `The safeTxHash in the transaction (${claimed}) does not match the hash computed from its fields ` +
        `(${manualSafeTxHash(transaction())}); refusing to sign`,
    );
  });

  it('decodes the calldata once, including MultiSend', () => {
    expect(parseSigningRequest(JSON.stringify(transactionJson(fixture))).call).toMatchObject({
      kind: 'function',
      name: 'transfer',
    });
  });

  it('refuses a malformed MultiSend payload while parsing', () => {
    const json = JSON.stringify(
      transactionJson(fixture, { to: fakeMultiSendAddress(), data: multiSendData('0x00'), operation: 1 }),
    );
    expect(() => parseSigningRequest(json)).toThrow('Malformed MultiSend payload');
  });

  it('refuses a duplicate key, even one spelled with escapes', () => {
    const json = JSON.stringify(transactionJson(fixture));
    const duplicate = json.replace('{', `{"d\\u0061ta":"${fixture.transferData}",`);
    expect(() => parseSigningRequest(duplicate)).toThrow('Duplicate key in transaction JSON: data');
  });

  it('makes a duplicate key printable in the error', () => {
    expect(() => parseSigningRequest('{"\\u001b":1,"\\u001b":2}')).toThrow(
      'Duplicate key in transaction JSON: \\u{1b}',
    );
  });

  it('reports schema errors with the field name', () => {
    const json = JSON.stringify(transactionJson(fixture, { safeVersion: '1.1.1' }));
    expect(() => parseSigningRequest(json)).toThrow('Invalid transaction: ');
    expect(() => parseSigningRequest(json)).toThrow('safeVersion');
  });
});

describe('parseSigningRequest JSON checks', () => {
  it('refuses malformed JSON with a clear error', () => {
    expect(() => parseSigningRequest('{"safeAddress": ')).toThrow('Transaction is not valid JSON');
  });

  it('refuses JSON larger than 1 MiB without parsing it', () => {
    expect(() => parseSigningRequest(' '.repeat(1024 * 1024 + 1))).toThrow(
      'Transaction JSON is larger than 1048576 bytes',
    );
  });

  it('counts the size in UTF-8 bytes, not characters', () => {
    const json = JSON.stringify(transactionJson(fixture));
    const padded = `${json.padEnd(1024 * 1024 - 1, ' ')}\u00e9`;
    expect(padded).toHaveLength(1024 * 1024);
    expect(() => parseSigningRequest(padded)).toThrow('Transaction JSON is larger than 1048576 bytes');
  });

  it('accepts exactly 1 MiB (whitespace padding)', () => {
    const json = JSON.stringify(transactionJson(fixture));
    expect(parseSigningRequest(json.padEnd(1024 * 1024, ' ')).transaction.nonce).toBe(BigInt(fixture.nonce));
  });
});
