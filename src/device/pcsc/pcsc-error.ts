import { PCSC_MESSAGES } from '#src/device/pcsc/pcsc.messages.ts';
import {
  HEX_RADIX,
  SCARD_CODE_NAMES,
  SCARD_E_NO_SERVICE,
  STATUS_CODE_HEX_DIGITS,
  SCARD_E_SERVICE_STOPPED,
  SCARD_W_SECURITY_VIOLATION,
} from '#src/device/pcsc/pcsc.constants.ts';

/**
 * Turns a failing PC/SC status code into an error a user can act on.
 *
 * @param {number} code - The status code, unsigned 32-bit.
 * @param {string} operation - The PC/SC function that returned it, e.g. `SCardConnect`.
 *
 * @returns {Error} How to start the service, why access was denied, or the operation with the code's name (or hex).
 */
export function pcscError(code: number, operation: string): Error {
  if (code === SCARD_E_NO_SERVICE || code === SCARD_E_SERVICE_STOPPED) {
    return new Error(PCSC_MESSAGES.noService);
  }
  if (code === SCARD_W_SECURITY_VIOLATION) {
    return new Error(PCSC_MESSAGES.securityViolation);
  }
  const name =
    SCARD_CODE_NAMES.get(code) ?? `0x${code.toString(HEX_RADIX).toUpperCase().padStart(STATUS_CODE_HEX_DIGITS, '0')}`;
  return new Error(PCSC_MESSAGES.failed(operation, name));
}
