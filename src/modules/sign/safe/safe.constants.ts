import { parseAbi, type Hex, toFunctionSelector } from 'viem';
import type { SafeOperation, MultiSendDeployment } from '#src/modules/sign/safe/safe.types.ts';

/** Safe versions whose EIP-712 domain is `{ chainId, verifyingContract }`; older ones use another domain. */
export const SUPPORTED_SAFE_VERSIONS = ['1.3.0', '1.4.1', '1.5.0'] as const;

/** EIP-712 types of a Safe transaction, fields in contract order. */
export const SAFE_TX_TYPES = {
  SafeTx: [
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'data', type: 'bytes' },
    { name: 'operation', type: 'uint8' },
    { name: 'safeTxGas', type: 'uint256' },
    { name: 'baseGas', type: 'uint256' },
    { name: 'gasPrice', type: 'uint256' },
    { name: 'gasToken', type: 'address' },
    { name: 'refundReceiver', type: 'address' },
    { name: 'nonce', type: 'uint256' },
  ],
} as const;

/** Largest transaction JSON accepted, in UTF-8 bytes (1 MiB). */
export const MAX_TRANSACTION_JSON_BYTES = 1024 * 1024;

/** A uint256 as a decimal string: digits only, no sign, no leading zero. */
export const DECIMAL_PATTERN = /^(?:0|[1-9][0-9]*)$/u;

/** Number of decimal digits of 2^256 - 1. */
export const MAX_UINT256_DIGITS = 78;

/** The hex digits of whole bytes (possibly none), after the `0x` prefix. */
export const HEX_BYTES_DIGITS_PATTERN = /^(?:[0-9a-fA-F]{2})*$/u;

/** Safe operation codes. */
export const OPERATION = { CALL: 0, DELEGATECALL: 1 } as const;

/** Display names of the operation codes. */
export const OPERATION_NAMES: Readonly<Record<SafeOperation, string>> = {
  [OPERATION.CALL]: 'CALL',
  [OPERATION.DELEGATECALL]: 'DELEGATECALL',
};

/** Names of well-known chains. */
export const CHAIN_NAMES: ReadonlyMap<number, string> = new Map([
  [1, 'Ethereum'],
  [10, 'Optimism'],
  [56, 'BNB Smart Chain'],
  [100, 'Gnosis'],
  [137, 'Polygon'],
  [8453, 'Base'],
  [42_161, 'Arbitrum One'],
  [11_155_111, 'Sepolia'],
]);

/** Native currency symbol of each well-known chain, for values shown in whole units. */
export const NATIVE_CURRENCIES: ReadonlyMap<number, string> = new Map([
  [1, 'ETH'],
  [10, 'ETH'],
  [56, 'BNB'],
  [100, 'xDAI'],
  [137, 'POL'],
  [8453, 'ETH'],
  [42_161, 'ETH'],
  [11_155_111, 'SepoliaETH'],
]);

/** An `approve` amount at or above this is flagged as unlimited or excessive. */
export const UNLIMITED_APPROVAL_THRESHOLD = 2n ** 128n;

/** Most inner transactions accepted in one MultiSend payload. */
export const MAX_MULTISEND_TRANSACTIONS = 64;

/** Byte sizes of the packed MultiSend transaction header. */
export const MULTISEND_LAYOUT = {
  OPERATION_BYTES: 1,
  TO_BYTES: 20,
  VALUE_BYTES: 32,
  DATA_LENGTH_BYTES: 32,
} as const;

/** Size of a function selector. */
export const SELECTOR_BYTES = 4;

/** Calls this tool decodes: ERC-20 transfers and approvals, Safe (up to 1.5.0) configuration changes and MultiSend. */
export const KNOWN_FUNCTIONS_ABI = parseAbi([
  'function transfer(address to, uint256 amount)',
  'function approve(address spender, uint256 amount)',
  'function transferFrom(address from, address to, uint256 amount)',
  'function addOwnerWithThreshold(address owner, uint256 threshold)',
  'function removeOwner(address prevOwner, address owner, uint256 threshold)',
  'function swapOwner(address prevOwner, address oldOwner, address newOwner)',
  'function changeThreshold(uint256 threshold)',
  'function enableModule(address module)',
  'function disableModule(address prevModule, address module)',
  'function setGuard(address guard)',
  'function setModuleGuard(address moduleGuard)',
  'function setFallbackHandler(address handler)',
  'function multiSend(bytes transactions)',
]);

/** Selectors of the functions this tool decodes. */
export const KNOWN_SELECTORS: ReadonlySet<Hex> = new Set(KNOWN_FUNCTIONS_ABI.map((item) => toFunctionSelector(item)));

/** What each known function is, as shown to the user. */
export const FUNCTION_LABELS: ReadonlyMap<string, string> = new Map([
  ['transfer', 'ERC-20 transfer'],
  ['approve', 'ERC-20 approve'],
  ['transferFrom', 'ERC-20 transferFrom'],
  ['addOwnerWithThreshold', 'Safe addOwnerWithThreshold'],
  ['removeOwner', 'Safe removeOwner'],
  ['swapOwner', 'Safe swapOwner'],
  ['changeThreshold', 'Safe changeThreshold'],
  ['enableModule', 'Safe enableModule'],
  ['disableModule', 'Safe disableModule'],
  ['setGuard', 'Safe setGuard'],
  ['setModuleGuard', 'Safe setModuleGuard'],
  ['setFallbackHandler', 'Safe setFallbackHandler'],
]);

/** Column where field values start. */
export const VALUE_COLUMN = 19;

/** Indentation of top-level fields. */
export const FIELD_INDENT = 2;

/** Extra indentation per nesting level. */
export const NEST_INDENT = 2;

/**
 * Bytes of undecoded calldata shown at each end of its hex dump; longer calldata has its middle left out, so a huge
 * payload cannot push the other fields off the screen. The safeTxHash still covers every byte.
 */
export const HEX_DUMP_EDGE_BYTES = 32;

/** Starts each line of the transaction review, so the review reads as one block. */
export const REVIEW_RAIL = '│ ';

/** Splits a review line into its label (with the colon and the padding after it) and its value. */
export const FIELD_PARTS = /^(?<label>\s*[^:]+:\s+)(?<value>.*)$/su;

/**
 * Every published Safe MultiSend and MultiSendCallOnly deployment, keyed by lower-case address: the only contracts
 * `yksafe sign` lets a Safe DELEGATECALL. From safe-global/safe-deployments (`src/assets/v<version>/multi_send.json` and
 * `multi_send_call_only.json`: the canonical, eip155 and zksync deployments). Only the 1.5.0 contracts replace an inner
 * `to` of `address(0)` with `address(this)`, the Safe (`to := or(to, mul(iszero(to), address()))` in their source).
 */
export const MULTISEND_DEPLOYMENTS: ReadonlyMap<string, MultiSendDeployment> = new Map([
  ['0xa238cbeb142c10ef7ad8442c6d1f9e89e07e7761', { label: 'Safe MultiSend 1.3.0', defaultsZeroToSelf: false }],
  ['0x998739bfdaadde7c933b942a68053933098f9eda', { label: 'Safe MultiSend 1.3.0', defaultsZeroToSelf: false }],
  ['0x0dfcccb95225ffb03c6fbb2559b530c2b7c8a912', { label: 'Safe MultiSend 1.3.0', defaultsZeroToSelf: false }],
  ['0x40a2accbd92bca938b02010e17a5b8929b49130d', { label: 'Safe MultiSendCallOnly 1.3.0', defaultsZeroToSelf: false }],
  ['0xa1dabef33b3b82c7814b6d82a79e50f4ac44102b', { label: 'Safe MultiSendCallOnly 1.3.0', defaultsZeroToSelf: false }],
  ['0xf220d3b4dfb23c4ade8c88e526c1353abacbc38f', { label: 'Safe MultiSendCallOnly 1.3.0', defaultsZeroToSelf: false }],
  ['0x38869bf66a61cf6bdb996a6ae40d5853fd43b526', { label: 'Safe MultiSend 1.4.1', defaultsZeroToSelf: false }],
  ['0x309d0b190fecca8e1d5d8309a16f7e3cb133e885', { label: 'Safe MultiSend 1.4.1', defaultsZeroToSelf: false }],
  ['0x9641d764fc13c8b624c04430c7356c1c7c8102e2', { label: 'Safe MultiSendCallOnly 1.4.1', defaultsZeroToSelf: false }],
  ['0x0408ef011960d02349d50286d20531229bcef773', { label: 'Safe MultiSendCallOnly 1.4.1', defaultsZeroToSelf: false }],
  ['0x218543288004cd07832472d464648173c77d7eb7', { label: 'Safe MultiSend 1.5.0', defaultsZeroToSelf: true }],
  ['0xa83c336b20401af773b6219ba5027174338d1836', { label: 'Safe MultiSendCallOnly 1.5.0', defaultsZeroToSelf: true }],
]);
