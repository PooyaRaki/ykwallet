import process from 'node:process';
import { faker } from '@faker-js/faker';
import { vi, expect, describe, test as it } from 'vitest';
import { PCSC_MESSAGES } from '#src/device/pcsc/pcsc.messages.ts';
import { PCSC_ABIS } from '#src/device/pcsc/pcsc-abi.constants.ts';
import { loadPcscNative, withoutFfiWarning } from '#src/device/pcsc/pcsc-library.ts';

/** The start of the warning Node prints when `node:ffi` loads. */
const FFI_WARNING = 'FFI is an experimental feature and might change at any time';

describe('withoutFfiWarning', () => {
  it('drops only the FFI experimental warning while the action runs', async () => {
    const emitWarning = vi.spyOn(process, 'emitWarning').mockImplementation(() => undefined);
    const other = faker.lorem.sentence();
    await withoutFfiWarning(async () => {
      process.emitWarning(FFI_WARNING, 'ExperimentalWarning');
      process.emitWarning(new Error(FFI_WARNING));
      process.emitWarning(other, 'ExperimentalWarning');
      await Promise.resolve();
    });
    expect(emitWarning.mock.calls).toEqual([[other, 'ExperimentalWarning']]);
    emitWarning.mockRestore();
  });

  it('restores process.emitWarning after the action, even when it throws', async () => {
    const original = process.emitWarning;
    const failure = new Error(faker.lorem.sentence());
    await expect(withoutFfiWarning(() => Promise.reject(failure))).rejects.toBe(failure);
    expect(process.emitWarning).toBe(original);
  });

  it('returns what the action returns', async () => {
    const value = faker.string.uuid();
    await expect(withoutFfiWarning(() => Promise.resolve(value))).resolves.toBe(value);
  });
});

describe('loadPcscNative', () => {
  it('names what to install when the library cannot be loaded', async () => {
    const abi = { ...PCSC_ABIS.linux, libraryPath: faker.system.filePath() };
    await expect(loadPcscNative(abi)).rejects.toThrow(PCSC_MESSAGES.libraryMissing('linux'));
  });
});
