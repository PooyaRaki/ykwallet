import { SUPPORTED_SAFE_VERSIONS } from '#src/modules/safe/tx/tx.constants.ts';

/** The French text of the Safe transaction schema. */
export const FR = {
  transactionContext: 'transaction',
  uint256Range: 'doit être au plus 2^256 - 1',
  uint256Format: 'doit être une chaîne de chiffres décimaux sans zéro initial',
  hexData: 'doit être une suite d’octets en hexadécimal avec le préfixe 0x',
  safeVersionRange: `doit être l’une de celles-ci : ${SUPPORTED_SAFE_VERSIONS.join(', ')} (les Safe plus anciens utilisent un autre domaine EIP-712)`,
  operationRange: 'doit être 0 (CALL) ou 1 (DELEGATECALL)',
};
