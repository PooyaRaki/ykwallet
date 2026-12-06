import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { pcscError } from '#src/device/pcsc/pcsc-error.ts';
import { PCSC_MESSAGES } from '#src/device/pcsc/pcsc.messages.ts';
import {
  SCARD_E_NO_SERVICE,
  SCARD_E_SERVICE_STOPPED,
  SCARD_E_SHARING_VIOLATION,
  SCARD_W_SECURITY_VIOLATION,
} from '#src/device/pcsc/pcsc.constants.ts';

describe('pcscError', () => {
  it.each([SCARD_E_NO_SERVICE, SCARD_E_SERVICE_STOPPED])('tells how to start the service for %d', (code) => {
    expect(pcscError(code, faker.word.verb()).message).toBe(PCSC_MESSAGES.noService);
  });

  it('explains a denied access', () => {
    expect(pcscError(SCARD_W_SECURITY_VIOLATION, faker.word.verb()).message).toBe(PCSC_MESSAGES.securityViolation);
  });

  it('names a known code with the operation', () => {
    const operation = faker.word.verb();
    expect(pcscError(SCARD_E_SHARING_VIOLATION, operation).message).toBe(
      PCSC_MESSAGES.failed(operation, 'SCARD_E_SHARING_VIOLATION'),
    );
  });

  it('shows an unknown code as 8 upper-case hex digits', () => {
    const operation = faker.word.verb();
    const code = faker.number.int({ min: 0x80_10_00_70, max: 0x80_10_00_ff });
    expect(pcscError(code, operation).message).toBe(
      PCSC_MESSAGES.failed(operation, `0x${code.toString(16).toUpperCase()}`),
    );
  });

  it('pads a small unknown code to 8 digits', () => {
    const operation = faker.word.verb();
    expect(pcscError(1, operation).message).toBe(PCSC_MESSAGES.failed(operation, '0x00000001'));
  });
});
