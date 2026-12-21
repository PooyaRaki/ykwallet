import type { Messages } from '#src/modules/safe/tx/locales/messages.types.ts';
import { SUPPORTED_SAFE_VERSIONS } from '#src/modules/safe/tx/tx.constants.ts';

/** The German text of the Safe transaction schema. */
export const DE: Messages = {
  transactionContext: 'Transaktion',
  uint256Range: 'darf höchstens 2^256 - 1 sein',
  uint256Format: 'muss eine Dezimalzahl aus Ziffern ohne führende Null sein',
  hexData: 'muss aus Hex-Bytes mit dem Präfix 0x bestehen',
  safeVersionRange: `muss eine von ${SUPPORTED_SAFE_VERSIONS.join(', ')} sein (ältere Safes verwenden eine andere EIP-712-Domain)`,
  operationRange: 'muss 0 (CALL) oder 1 (DELEGATECALL) sein',
};
