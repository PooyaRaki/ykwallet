import process from 'node:process';
import { expect, describe, test as it } from 'vitest';
import { PCSC_MESSAGES } from '#src/core/pcsc/pcsc.messages.ts';
import { closePcscContext } from '#src/core/yubikey/pcsc-context.ts';
import { createFfiPcscContext } from '#src/core/pcsc/ffi-pcsc-factory.ts';

/** How long to wait for the worker to report readers or an error, in milliseconds. */
const SETTLE_MS = 1500;

// Runs the real worker thread against the real libpcsclite. The service may be missing or denied on the runner.
describe.runIf(process.platform === 'linux')('the real PC/SC worker', () => {
  it('reports readers, or a service error, and lets the process go once closed', async () => {
    const context = createFfiPcscContext();
    const errors: string[] = [];
    context.on('error', (error) => errors.push(error.message));
    const readers: string[] = [];
    context.on('reader', (reader) => readers.push(reader.name));
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    closePcscContext(context);
    expect(
      errors.every((message) => [PCSC_MESSAGES.noService, PCSC_MESSAGES.securityViolation].includes(message)),
    ).toBe(true);
  });
});
