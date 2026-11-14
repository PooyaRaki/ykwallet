import { describe, expect, test as it } from 'bun:test';
import { getAddress } from 'viem';
import { confirmSigningRequest } from './confirm.ts';
import { RawTerminal } from './raw-terminal.ts';
import { parseWith } from '../utils/validation.ts';
import { InputCancelledError } from './input-cancelled-error.ts';
import { FakeTerminal } from '../testing/fake-terminal.ts';
import type { AvailableYubiKey } from '../types/yubikey.types.ts';
import { safeTransactionSchema } from '../safe/safe.schemas.ts';
import { computeSafeTxHash } from '../safe/safe-transaction.ts';
import { transactionJson } from '../testing/safe-tx-fixture.ts';
import type { SigningRequest } from '../types/safe.types.ts';
import { decodeCalldata } from '../safe/calldata-decoder.ts';

const key: AvailableYubiKey = {
  available: true,
  readerName: 'Yubico YubiKey 0',
  serial: '00000001',
  firmwareVersion: { major: 5, minor: 7, patch: 2 },
  address: getAddress(`0x${'a1'.repeat(20)}`),
};

const transaction = parseWith(safeTransactionSchema, transactionJson({ operation: 1 }), 'transaction');
const request: SigningRequest = {
  transaction,
  hash: computeSafeTxHash(transaction),
  call: decodeCalldata(transaction.data),
};
const prompt = 'Type "sign" to sign this transaction with the YubiKey (anything else aborts): ';

/**
 * Runs the confirmation with a scripted answer.
 *
 * @param answer - Keystrokes typed at the prompt.
 * @param typeAhead - Keystrokes typed before the prompt appears.
 * @returns The outcome and the screen.
 */
async function confirm(answer: string, typeAhead?: string): Promise<{ outcome: unknown; screen: string }> {
  const terminal = new FakeTerminal().willType(answer);
  const raw = RawTerminal.open(terminal, { onInterrupt: () => undefined, drainMs: 0 });
  const pending = confirmSigningRequest(request, key, { terminal: raw, stderr: terminal.screen });
  if (typeAhead !== undefined) {
    terminal.type(typeAhead);
  }
  const outcome = await pending.then(
    () => 'confirmed',
    (error: unknown) => error,
  );
  raw.close();
  return { outcome, screen: terminal.screen.text };
}

describe('confirmSigningRequest', () => {
  it('shows the decoded transaction, hash, signer and warnings, then proceeds on exactly "sign"', async () => {
    const { outcome, screen } = await confirm('sign\r');
    expect(outcome).toBe('confirmed');
    expect(screen).toStartWith('Safe transaction to sign (check every line):\n');
    expect(screen).toContain(`  safeTxHash:      ${request.hash}\n`);
    expect(screen).toContain(`  Signer:          ${key.address}\n`);
    expect(screen).toContain('!!! WARNING: DELEGATECALL');
    expect(screen).toEndWith(`${prompt}sign\n`);
  });

  it.each(['', 's', 'sig'])('aborts on %p', async (answer) => {
    const { outcome } = await confirm(`${answer}\r`);
    expect((outcome as Error).message).toBe('Signing aborted by user');
  });

  it.each(['sign ', ' sign', 'signn', 'yes', 'Sign'])('rejects %p, which is not a prefix of "sign"', async (answer) => {
    const { outcome } = await confirm(`${answer}\r`);
    expect((outcome as Error).message).toBe('Invalid Confirmation: not an accepted answer');
  });

  it('echoes a prefix of "sign" in clear and aborts on it', async () => {
    const { outcome, screen } = await confirm('si\r');
    expect((outcome as Error).message).toBe('Signing aborted by user');
    expect(screen).toEndWith(`${prompt}si\n`);
  });

  it('echoes a PIN typed at the prompt as * only', async () => {
    const { outcome, screen } = await confirm('123456\r');
    expect((outcome as Error).message).toBe('Invalid Confirmation: not an accepted answer');
    expect(screen).toEndWith(`${prompt}******\n`);
  });

  it('never takes "sign" typed before the prompt as the answer', async () => {
    const { outcome } = await confirm('si\r', 'sign\r');
    expect((outcome as Error).message).toBe('Signing aborted by user');
  });

  it('cancels on Ctrl+C', async () => {
    const { outcome } = await confirm('\u0003');
    expect(outcome).toBeInstanceOf(InputCancelledError);
    expect((outcome as Error).message).toBe('Confirmation entry cancelled');
  });
});
