import process from 'node:process';
import { expect, describe, test as it } from 'vitest';
import { selectAbi } from '#src/device/pcsc/pcsc-abi.ts';
import { loadPcscNative } from '#src/device/pcsc/pcsc-library.ts';
import { SCARD_E_NO_SERVICE, SCARD_W_SECURITY_VIOLATION } from '#src/device/pcsc/pcsc.constants.ts';

// Loads the real libpcsclite: every symbol and signature must bind. The service itself may be missing on the runner.
describe.runIf(process.platform === 'linux')('the real libpcsclite', () => {
  it('binds every function and opens a context, or fails with a service code', async () => {
    const native = await loadPcscNative(selectAbi(process.platform, process.arch));
    const context = native.establishContext();
    const outcome = context.ok
      ? { listed: native.listReaders(context.value).ok, released: native.releaseContext(context.value) }
      : { code: context.code };
    expect([
      { listed: true, released: 0 },
      { code: SCARD_E_NO_SERVICE },
      { code: SCARD_W_SECURITY_VIOLATION },
    ]).toContainEqual(outcome);
  });
});
