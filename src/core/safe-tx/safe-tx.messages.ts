import { localize } from '#src/shared/i18n/localize.ts';
import { SUPPORTED_SAFE_VERSIONS } from '#src/core/safe-tx/safe-tx.constants.ts';

/** The English text of the Safe transaction schema: the reference every other locale follows. */
const EN = {
  /** What `parseWith` validates. */
  transactionContext: 'transaction',
  /** A uint256 above 2^256 - 1. */
  uint256Range: 'must be at most 2^256 - 1',
  /** A uint256 that is not plain decimal digits. */
  uint256Format: 'must be a decimal string of digits without a leading zero',
  /** Data that is not hex bytes. */
  hexData: 'must be 0x-prefixed hex bytes',
  /** A Safe version this tool cannot hash for. */
  safeVersionRange: `must be one of ${SUPPORTED_SAFE_VERSIONS.join(', ')} (older Safes use a different EIP-712 domain)`,
  /** An operation code other than CALL or DELEGATECALL. */
  operationRange: 'must be 0 (CALL) or 1 (DELEGATECALL)',
};

/** The text of the Safe transaction schema, in the locale of the environment. */
export const SAFE_TX_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
