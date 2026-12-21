import { localize } from '#src/shared/i18n/localize.ts';
import { SUPPORTED_SAFE_VERSIONS } from '#src/modules/safe/tx/tx.constants.ts';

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

/** The German text of the Safe transaction schema. */
const DE: typeof EN = {
  transactionContext: 'Transaktion',
  uint256Range: 'darf höchstens 2^256 - 1 sein',
  uint256Format: 'muss eine Dezimalzahl aus Ziffern ohne führende Null sein',
  hexData: 'muss aus Hex-Bytes mit dem Präfix 0x bestehen',
  safeVersionRange: `muss eine von ${SUPPORTED_SAFE_VERSIONS.join(', ')} sein (ältere Safes verwenden eine andere EIP-712-Domain)`,
  operationRange: 'muss 0 (CALL) oder 1 (DELEGATECALL) sein',
};

/** The text of the Safe transaction schema, in the locale of the environment. */
export const SAFE_TX_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
