import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { heading } from '#src/testing/screen-text.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { resultOrError } from '#src/testing/result-or-error.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { RawTerminal } from '#src/core/terminal/raw-terminal.ts';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import type { AvailableYubiKey } from '#src/core/yubikey/yubikey.types.ts';
import { confirmSigningRequest } from '#src/modules/safe/sign/sign.service.ts';
import type { SigningRequest } from '#src/modules/safe/sign/safe/safe.types.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';
import { fakePin, fakeSerial, fakeAddress, fakeReaderName, fakeSafeTxFixture } from '#src/testing/faker.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

const address = fakeAddress();
const key: AvailableYubiKey = {
  available: true,
  readerName: fakeReaderName(),
  serial: fakeSerial(),
  firmwareVersion: { major: 5, minor: 7, patch: 2 },
  address,
  keyId: address,
};

const request: SigningRequest = parseSigningRequest(JSON.stringify(transactionJson(fixture, { gasPrice: '1' })));
const prompt = 'Type "sign" to sign this transaction with the YubiKey (anything else aborts): ';

/**
 * Runs the confirmation with a scripted answer.
 *
 * @param {string} answer - What the user types at the prompt.
 * @param {string} [typeAhead] - Keystrokes typed before the prompt appears.
 *
 * @returns {Promise<{ outcome: unknown; screen: string }>} `confirmed` or the error, and everything shown.
 */
async function confirm(answer: string, typeAhead?: string): Promise<{ outcome: unknown; screen: string }> {
  const terminal = new FakeTerminal().willType(answer);
  const raw = RawTerminal.open(terminal, { onInterrupt: () => undefined, drainMs: 0 });
  const pending = confirmSigningRequest(request, key, { terminal: raw, stderr: terminal.screen });
  if (typeAhead !== undefined) {
    terminal.type(typeAhead);
  }
  const outcome = (await resultOrError(pending)) ?? 'confirmed';
  raw.close();
  return { outcome, screen: terminal.screen.text };
}

describe('confirmSigningRequest', () => {
  it('shows the decoded transaction, hash, signer and warnings, then proceeds on exactly "sign"', async () => {
    const { outcome, screen } = await confirm('sign\r');
    expect(outcome).toBe('confirmed');
    expect(screen).toStartWith(heading(`${EMOJI.transaction} Safe transaction to sign (check every line)`));
    expect(screen).toContain(`  safeTxHash:      ${request.hash}\n`);
    expect(screen).toContain(`  Signer:          ${key.address}\n`);
    expect(screen).toContain(`${EMOJI.alert} WARNING: Nonzero gasPrice (1)`);
    expect(screen).toEndWith(`${prompt}sign\n`);
  });

  it.each(['', 's', 'sig'])('aborts on %p', async (answer) => {
    const { outcome } = await confirm(`${answer}\r`);
    expect(asError(outcome).message).toBe('Signing aborted by user');
  });

  it.each(['sign ', ' sign', 'signn', 'yes', 'Sign'])('rejects %p, which is not a prefix of "sign"', async (answer) => {
    const { outcome } = await confirm(`${answer}\r`);
    expect(asError(outcome).message).toBe('Invalid Confirmation: not an accepted answer');
  });

  it('echoes a prefix of "sign" in clear and aborts on it', async () => {
    const { outcome, screen } = await confirm('si\r');
    expect(asError(outcome).message).toBe('Signing aborted by user');
    expect(screen).toEndWith(`${prompt}si\n`);
  });

  it('echoes a PIN typed at the prompt as * only', async () => {
    const pin = fakePin();
    const { outcome, screen } = await confirm(`${pin}\r`);
    expect(asError(outcome).message).toBe('Invalid Confirmation: not an accepted answer');
    expect(screen).toEndWith(`${prompt}${'*'.repeat(pin.length)}\n`);
  });

  it('never takes "sign" typed before the prompt as the answer', async () => {
    const { outcome } = await confirm('si\r', 'sign\r');
    expect(asError(outcome).message).toBe('Signing aborted by user');
  });

  it('cancels on Ctrl+C', async () => {
    const { outcome } = await confirm('\u0003');
    expect(outcome).toBeInstanceOf(InputCancelledError);
    expect(asError(outcome).message).toBe('Confirmation entry cancelled');
  });
});
