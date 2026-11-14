// Safe transaction JSON fixtures. Only imported by tests.
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Address, type Hex, encodeFunctionData, getAddress, parseAbi } from 'viem';

/** The Safe used by the fixtures. */
export const SAFE_ADDRESS: Address = getAddress('0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe');
/** An ERC-20 token contract. */
export const TOKEN_ADDRESS: Address = getAddress('0x70ce070ce070ce070ce070ce070ce070ce070ce0');
/** A recipient. */
export const RECIPIENT: Address = getAddress('0xbeefbeefbeefbeefbeefbeefbeefbeefbeefbeef');
/** The zero address. */
export const ZERO_ADDRESS: Address = '0x0000000000000000000000000000000000000000';

/** Test ABI for building calldata independently of the code under test. */
export const testAbi = parseAbi([
  'function transfer(address to, uint256 amount)',
  'function approve(address spender, uint256 amount)',
  'function transferFrom(address from, address to, uint256 amount)',
  'function addOwnerWithThreshold(address owner, uint256 threshold)',
  'function removeOwner(address prevOwner, address owner, uint256 threshold)',
  'function swapOwner(address prevOwner, address oldOwner, address newOwner)',
  // biome-ignore lint/security/noSecrets: an ABI signature, not a secret.
  'function changeThreshold(uint256 threshold)',
  'function enableModule(address module)',
  'function disableModule(address prevModule, address module)',
  'function setGuard(address guard)',
  'function setModuleGuard(address moduleGuard)',
  'function setFallbackHandler(address handler)',
  'function multiSend(bytes transactions)',
]);

/** ERC-20 transfer of 1000 units to {@link RECIPIENT}. */
export const TRANSFER_DATA: Hex = encodeFunctionData({
  abi: testAbi,
  functionName: 'transfer',
  args: [RECIPIENT, 1000n],
});

/** The transaction file contents, as JSON values. */
export type TransactionJson = Record<string, unknown>;

/**
 * A valid transaction file: an ERC-20 transfer on Ethereum mainnet.
 *
 * @param overrides - Fields to replace or add.
 * @returns The JSON object.
 */
export function transactionJson(overrides: TransactionJson = {}): TransactionJson {
  return {
    safeAddress: SAFE_ADDRESS,
    chainId: 1,
    safeVersion: '1.4.1',
    to: TOKEN_ADDRESS,
    value: '0',
    data: TRANSFER_DATA,
    operation: 0,
    safeTxGas: '0',
    baseGas: '0',
    gasPrice: '0',
    gasToken: ZERO_ADDRESS,
    refundReceiver: ZERO_ADDRESS,
    nonce: '7',
    ...overrides,
  };
}

/**
 * Writes a file into a fresh temporary directory.
 *
 * @param contents - File contents.
 * @param name - File name.
 * @returns The file path.
 */
export async function writeTempFile(contents: string | Buffer, name = 'safe-tx.json'): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'safe-tx-'));
  const path = join(directory, name);
  await writeFile(path, contents);
  return path;
}

/**
 * Packs MultiSend transactions (operation uint8, to, value uint256, data length uint256, data).
 *
 * @param transactions - Inner transactions.
 * @returns The packed payload.
 */
export function packMultiSend(
  transactions: readonly { operation: number; to: Address; value: bigint; data: Hex }[],
): Hex {
  const parts = transactions.map((transaction) => {
    const data = transaction.data.slice(2);
    return [
      transaction.operation.toString(16).padStart(2, '0'),
      transaction.to.slice(2).toLowerCase(),
      transaction.value.toString(16).padStart(64, '0'),
      (data.length / 2).toString(16).padStart(64, '0'),
      data,
    ].join('');
  });
  return `0x${parts.join('')}`;
}

/**
 * Wraps a packed payload in `multiSend(bytes)` calldata.
 *
 * @param payload - Packed transactions.
 * @returns The calldata.
 */
export function multiSendData(payload: Hex): Hex {
  return encodeFunctionData({ abi: testAbi, functionName: 'multiSend', args: [payload] });
}
