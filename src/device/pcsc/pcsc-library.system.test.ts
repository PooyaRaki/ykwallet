import process from 'node:process';
import { expect, describe, test as it } from 'vitest';
import { selectAbi } from '#src/device/pcsc/pcsc-abi.ts';
import { loadPcscNative } from '#src/device/pcsc/pcsc-library.ts';
import {
  SCARD_E_NO_SERVICE,
  SCARD_E_SERVICE_STOPPED,
  SCARD_W_SECURITY_VIOLATION,
} from '#src/device/pcsc/pcsc.constants.ts';

// Loads the system PC/SC library of the platform the tests run on (libpcsclite, PCSC.framework or winscard.dll):
// every symbol and signature must bind. CI runs it on Linux, macOS and Windows. The service itself may be missing or
// stopped on the runner.
describe('the system PC/SC library', () => {
  it('binds every function and opens a context, or fails with a service code', async () => {
    const native = await loadPcscNative(selectAbi(process.platform, process.arch));
    const context = native.establishContext();
    const outcome = context.ok
      ? { listed: native.listReaders(context.value).ok, released: native.releaseContext(context.value) }
      : { code: context.code };
    expect([
      { listed: true, released: 0 },
      { code: SCARD_E_NO_SERVICE },
      { code: SCARD_E_SERVICE_STOPPED },
      { code: SCARD_W_SECURITY_VIOLATION },
    ]).toContainEqual(outcome);
  });
});
