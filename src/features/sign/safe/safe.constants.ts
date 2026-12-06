import { parseAbi, type Hex, toFunctionSelector } from 'viem';
import type { SafeOperation } from '#src/features/sign/safe/safe.types.ts';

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

/** Shown for any other chain id. */
export const UNKNOWN_CHAIN_NAME = 'unknown chain';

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

/** Unit shown for values on any other chain. */
export const UNKNOWN_NATIVE_CURRENCY = 'native units';

/** Why `multiSend` calldata is not expanded when the Safe does not DELEGATECALL a published MultiSend with it. */
export const MULTISEND_NOT_RUN_REASON =
  'multiSend only runs as the Safe through a DELEGATECALL to a canonical MultiSend';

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

/**
 * Shown after an inner MultiSend target encoded as the zero address when the MultiSend is a 1.5.0 one: only those
 * replace it with `address()`, which under the DELEGATECALL is the Safe itself.
 */
export const MULTISEND_SELF_TARGET_NOTE = '(encoded as 0x0 = the Safe itself)';

/** Shown after an inner target of the zero address when the MultiSend (before 1.5.0) calls that address as it is. */
export const MULTISEND_ZERO_TARGET_NOTE = '(the zero address: this MultiSend does not send it to the Safe)';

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

/** Warning for each Safe configuration change. */
export const SAFE_CONFIG_WARNINGS: ReadonlyMap<string, string> = new Map([
  ['addOwnerWithThreshold', 'adds a Safe owner and changes the threshold'],
  ['removeOwner', 'removes a Safe owner and changes the threshold'],
  ['swapOwner', 'replaces a Safe owner'],
  ['changeThreshold', 'changes the Safe threshold'],
  ['enableModule', 'enables a Safe module, which can execute any transaction without the owners'],
  ['disableModule', 'disables a Safe module'],
  ['setGuard', 'sets the Safe guard, which can block every future transaction'],
  ['setModuleGuard', 'sets the Safe module guard, which can block or allow every future module transaction'],
  ['setFallbackHandler', 'sets the Safe fallback handler, which handles any call the Safe does not know'],
]);

/** Error message for any payload that does not split exactly into packed transactions. */
export const MALFORMED = 'Malformed MultiSend payload';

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

/** Prefix of each rendered warning, after its emoji. */
export const WARNING_PREFIX = 'WARNING: ';

/** Title of the transaction review. */
export const TRANSACTION_TITLE = 'Safe transaction to sign (check every line)';

/** Shown instead of the warnings when there are none. */
export const NO_WARNINGS = 'Warnings: none';

/** Starts each line of the transaction review, so the review reads as one block. */
export const REVIEW_RAIL = '│ ';

/** Splits a review line into its label (with the colon and the padding after it) and its value. */
export const FIELD_PARTS = /^(?<label>\s*[^:]+:\s+)(?<value>.*)$/su;
