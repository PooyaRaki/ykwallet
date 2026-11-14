import { describe, expect, test as it } from 'bun:test';
import { chmod, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Hex, concat, encodeAbiParameters, keccak256, toBytes } from 'viem';
import { computeSafeTxHash, loadSigningRequest } from './safe-transaction.ts';
import { parseWith } from '../utils/validation.ts';
import { safeTransactionSchema } from './safe.schemas.ts';
import type { SafeTransaction } from '../types/safe.types.ts';
import {
  RECIPIENT,
  SAFE_ADDRESS,
  TRANSFER_DATA,
  multiSendData,
  transactionJson,
  writeTempFile,
} from '../testing/safe-tx-fixture.ts';

/** `SafeTx` type hash as hard-coded in the Safe contracts (v1.3.0+). */
// biome-ignore lint/security/noSecrets: public constant from the Safe contracts.
const SAFE_TX_TYPEHASH = '0xbb8310d486368db6bd6f849402fdd73ad53d316b5a4b2644ad6efe0f941286d8';
/** `EIP712Domain(uint256 chainId,address verifyingContract)` type hash as hard-coded in the Safe contracts. */
// biome-ignore lint/security/noSecrets: public constant from the Safe contracts.
const DOMAIN_SEPARATOR_TYPEHASH = '0x47e79534a245952e8b16893a336b85a3d9ea9fa8c573f3d803afb92a79469218';

/**
 * Computes the safeTxHash the way `Safe.getTransactionHash` does, without viem's typed-data helpers:
 * keccak256(0x1901 ‖ domainSeparator ‖ keccak256(abi.encode(SAFE_TX_TYPEHASH, …, keccak256(data), …))).
 *
 * @param tx - Transaction.
 * @returns The hash.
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
 * @param overrides - Fields to change.
 * @returns The validated transaction.
 */
function transaction(overrides: Record<string, unknown> = {}): SafeTransaction {
  return parseWith(safeTransactionSchema, transactionJson(overrides), 'transaction');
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
    // biome-ignore lint/security/noSecrets: EIP-712 type string from the Safe contracts.
    expect(keccak256(toBytes('EIP712Domain(uint256 chainId,address verifyingContract)'))).toBe(
      DOMAIN_SEPARATOR_TYPEHASH,
    );
  });

  it.each([
    ['an ERC-20 transfer on mainnet', {}],
    ['a plain value transfer with empty data', { to: RECIPIENT, value: '1000000000000000000', data: '0x' }],
    ['a DELEGATECALL on Sepolia', { operation: 1, chainId: 11_155_111 }],
    [
      'refund parameters and large numbers',
      {
        safeTxGas: '50000',
        baseGas: '21000',
        gasPrice: '1',
        gasToken: RECIPIENT,
        refundReceiver: SAFE_ADDRESS,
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
    expect(computeSafeTxHash(transaction({ nonce: '8' }))).not.toBe(base);
    expect(computeSafeTxHash(transaction({ chainId: 10 }))).not.toBe(base);
    expect(computeSafeTxHash(transaction({ safeAddress: RECIPIENT }))).not.toBe(base);
  });
});

describe('loadSigningRequest', () => {
  it('loads the file and computes the hash locally', async () => {
    const path = await writeTempFile(JSON.stringify(transactionJson()));
    const request = await loadSigningRequest(path);
    expect(request.transaction).toEqual(transaction());
    expect(request.hash).toBe(manualSafeTxHash(transaction()));
  });

  it('accepts a safeTxHash in the file that matches (in any case)', async () => {
    const hash = manualSafeTxHash(transaction());
    const path = await writeTempFile(
      JSON.stringify(transactionJson({ safeTxHash: hash.toUpperCase().replace('0X', '0x') })),
    );
    expect((await loadSigningRequest(path)).hash).toBe(hash);
  });

  it('aborts when the safeTxHash in the file differs from the computed one', async () => {
    const claimed = `0x${'ab'.repeat(32)}`;
    const path = await writeTempFile(JSON.stringify(transactionJson({ safeTxHash: claimed })));
    await expect(loadSigningRequest(path)).rejects.toThrow(
      `The safeTxHash in the transaction file (${claimed}) does not match the hash computed from its fields ` +
        `(${manualSafeTxHash(transaction())}); refusing to sign`,
    );
  });

  it('decodes the calldata once, including MultiSend', async () => {
    const path = await writeTempFile(JSON.stringify(transactionJson()));
    expect((await loadSigningRequest(path)).call).toMatchObject({ kind: 'function', name: 'transfer' });
  });

  it('refuses a malformed MultiSend payload while loading', async () => {
    const path = await writeTempFile(JSON.stringify(transactionJson({ data: multiSendData('0x00') })));
    await expect(loadSigningRequest(path)).rejects.toThrow('Malformed MultiSend payload');
  });

  it('refuses a duplicate key, even one spelled with escapes', async () => {
    const json = JSON.stringify(transactionJson());
    const duplicate = json.replace('{', `{"d\\u0061ta":"${TRANSFER_DATA}",`);
    const path = await writeTempFile(duplicate);
    await expect(loadSigningRequest(path)).rejects.toThrow('Duplicate key in transaction JSON: data');
  });

  it('makes a duplicate key printable in the error', async () => {
    const path = await writeTempFile('{"\\u001b":1,"\\u001b":2}');
    await expect(loadSigningRequest(path)).rejects.toThrow('Duplicate key in transaction JSON: \\u{1b}');
  });

  it('reports schema errors with the field name', async () => {
    const path = await writeTempFile(JSON.stringify(transactionJson({ safeVersion: '1.1.1' })));
    await expect(loadSigningRequest(path)).rejects.toThrow('Invalid transaction file: ');
    await expect(loadSigningRequest(path)).rejects.toThrow('safeVersion');
  });
});

describe('loadSigningRequest file checks', () => {
  it('refuses malformed JSON with a clear error', async () => {
    const path = await writeTempFile('{"safeAddress": ');
    await expect(loadSigningRequest(path)).rejects.toThrow('Transaction file is not valid JSON');
  });

  it('refuses invalid UTF-8', async () => {
    const path = await writeTempFile(Buffer.from([0x7b, 0xff, 0x7d]));
    await expect(loadSigningRequest(path)).rejects.toThrow('Transaction file is not valid UTF-8');
  });

  it('refuses a file larger than 1 MiB without parsing it', async () => {
    const path = await writeTempFile(Buffer.alloc(1024 * 1024 + 1, 0x20));
    await expect(loadSigningRequest(path)).rejects.toThrow('Transaction file is larger than 1048576 bytes');
  });

  it('accepts exactly 1 MiB (whitespace padding)', async () => {
    const json = JSON.stringify(transactionJson());
    const path = await writeTempFile(json.padEnd(1024 * 1024, ' '));
    expect((await loadSigningRequest(path)).transaction.nonce).toBe(7n);
  });

  it('refuses something that is not a regular file', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'safe-tx-'));
    await expect(loadSigningRequest(directory)).rejects.toThrow('Transaction file must be a regular file');
  });

  it('reports a file it may not open', async () => {
    const path = await writeTempFile(JSON.stringify(transactionJson()));
    await chmod(path, 0o000);
    await expect(loadSigningRequest(path)).rejects.toThrow(`Cannot read the transaction file "${path}" (EACCES)`);
  });

  it('reports a missing file', async () => {
    const missing = join(await mkdtemp(join(tmpdir(), 'safe-tx-')), 'missing.json');
    await expect(loadSigningRequest(missing)).rejects.toThrow(`Cannot read the transaction file "${missing}" (ENOENT)`);
  });
});
