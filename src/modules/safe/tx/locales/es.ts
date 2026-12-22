import { SUPPORTED_SAFE_VERSIONS } from '#src/modules/safe/tx/tx.constants.ts';

/** The Spanish text of the Safe transaction schema. */
export const ES = {
  transactionContext: 'transacción',
  uint256Range: 'debe ser como máximo 2^256 - 1',
  uint256Format: 'debe ser una cadena de dígitos decimales sin cero inicial',
  hexData: 'debe ser una secuencia de bytes en hexadecimal con el prefijo 0x',
  safeVersionRange: `debe ser una de estas: ${SUPPORTED_SAFE_VERSIONS.join(', ')} (los Safe más antiguos usan otro dominio EIP-712)`,
  operationRange: 'debe ser 0 (CALL) o 1 (DELEGATECALL)',
};
