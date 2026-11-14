import { describe, expect, test as it } from 'bun:test';
import { recoverAddress } from 'viem';
import { FakeReader } from '../testing/fake-reader.ts';
import { fakeCard } from '../testing/fake-card.ts';
import { parseWith } from '../utils/validation.ts';
import { safeTransactionSchema } from '../safe/safe.schemas.ts';
import { computeSafeTxHash } from '../safe/safe-transaction.ts';
import { allResetAndReleased, runSign } from '../testing/sign-run.ts';
import { multiSendData, transactionJson, writeTempFile } from '../testing/safe-tx-fixture.ts';

/**
 * Writes a transaction file.
 *
 * @param overrides - Fields to change in the fixture.
 * @returns Its path.
 */
function txFileWith(overrides: Record<string, unknown> = {}): Promise<string> {
  return writeTempFile(JSON.stringify(transactionJson(overrides)));
}

describe('runSignCommand transaction verification', () => {
  it('signs the locally computed hash, after showing the decoded transaction and warnings', async () => {
    const overrides = { operation: 1, nonce: '42' };
    const file = await txFileWith(overrides);
    const hash = computeSafeTxHash(parseWith(safeTransactionSchema, transactionJson(overrides), 'transaction'));
    const card = fakeCard();
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stdout, stderr } = await runSign(
      [file, '--signer', card.address],
      [[reader]],
      ['sign\r', '123456\r'],
    );
    expect(exitCode).toBe(0);
    expect(await recoverAddress({ hash, signature: stdout.trim() as `0x${string}` })).toBe(card.address);
    expect(stderr).toContain('  Nonce:           42\n');
    expect(stderr).toContain('  Call:            ERC-20 transfer\n');
    expect(stderr).toContain(`  safeTxHash:      ${hash}\n`);
    expect(stderr).toContain('!!! WARNING: DELEGATECALL');
  });

  it('aborts with exit 1 before the PIN prompt unless the user types exactly "sign"', async () => {
    const file = await txFileWith();
    const card = fakeCard();
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stdout, stderr, contexts, terminal } = await runSign(
      [file, '--signer', card.address],
      [[reader]],
      ['Sign\r', '123456\r'],
    );
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toEndWith('(anything else aborts): ****\nError: Invalid Confirmation: not an accepted answer\n');
    expect(stderr).not.toContain('YubiKey user PIN');
    expect(card.headers).not.toContain('00200081');
    expect(card.headers).not.toContain('002A9E9A');
    expect(allResetAndReleased([reader], contexts)).toBe(true);
    expect(terminal.rawModes).toEqual([true, false]);
  });
});

describe('runSignCommand transaction file refusals', () => {
  it('refuses an invalid transaction file before discovery', async () => {
    const file = await txFileWith({ safeVersion: '1.2.0' });
    const { exitCode, stderr, contexts } = await runSign([file], []);
    expect(exitCode).toBe(1);
    expect(stderr).toStartWith('Error: Invalid transaction file: ');
    expect(stderr).toContain('safeVersion');
    expect(contexts).toEqual([]);
  });

  it('refuses a safeTxHash that does not match before discovery', async () => {
    const file = await txFileWith({ safeTxHash: `0x${'ab'.repeat(32)}` });
    const { exitCode, stderr, contexts } = await runSign([file], []);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('does not match the hash computed from its fields');
    expect(contexts).toEqual([]);
  });

  it.each([
    ['malformed', '0x0001'],
    ['empty', '0x'],
  ])('refuses a %s MultiSend payload before discovery, touching no card', async (_, payload) => {
    const file = await txFileWith({ data: multiSendData(payload as `0x${string}`), operation: 1 });
    const card = fakeCard();
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stderr, contexts } = await runSign([file, '--signer', card.address], [[reader]]);
    expect(exitCode).toBe(1);
    expect(stderr).toBe('Error: Malformed MultiSend payload\n');
    expect(contexts).toEqual([]);
    expect(card.headers).toEqual([]);
  });

  it('refuses a duplicate key before discovery', async () => {
    const json = JSON.stringify(transactionJson());
    const file = await writeTempFile(json.replace('{', '{"nonce":"8",'));
    const { exitCode, stderr, contexts } = await runSign([file], []);
    expect(exitCode).toBe(1);
    expect(stderr).toBe('Error: Duplicate key in transaction JSON: nonce\n');
    expect(contexts).toEqual([]);
  });
});
