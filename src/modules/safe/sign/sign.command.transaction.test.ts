import type { Hex } from 'viem';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { computeSafeTxHash } from '#src/modules/safe/tx/tx-hash.ts';
import { safeTransactionSchema } from '#src/modules/safe/tx/tx.schemas.ts';
import { multiSendData, transactionJson } from '#src/testing/safe-tx-fixture.ts';
import { runSign, signerOf, areAllResetAndReleased } from '#src/testing/sign-run.ts';
import {
  fakePin,
  fakeHash,
  fakeUint,
  fakeAddress,
  fakeReaderName,
  fakeSafeTxFixture,
  fakeMultiSendAddress,
} from '#src/testing/faker.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

const readerName = fakeReaderName();
const pin = fakePin();

/**
 * Serializes the transaction fixture as the command-line argument.
 *
 * @param {Record<string, unknown>} [overrides] - Fields to replace or add.
 *
 * @returns {string} The transaction JSON.
 */
function txJsonWith(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify(transactionJson(fixture, overrides));
}

describe('runSignCommand transaction verification', () => {
  it('signs the locally computed hash, after showing the decoded transaction and warnings', async () => {
    const nonce = fakeUint();
    const overrides = { gasPrice: '1', nonce };
    const json = txJsonWith(overrides);
    const hash = computeSafeTxHash(
      parseWith(safeTransactionSchema, transactionJson(fixture, overrides), 'transaction'),
    );
    const card = fakeCard();
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr } = await runSign(
      [json, '--signer', card.address],
      [[reader]],
      ['sign\r', `${pin}\r`],
    );
    expect(exitCode).toBe(0);
    expect(await signerOf(stdout, hash)).toBe(card.address);
    expect(
      [
        `  Nonce:           ${nonce}\n`,
        '  Call:            ERC-20 transfer\n',
        `  safeTxHash:      ${hash}\n`,
        `${EMOJI.alert} WARNING: Nonzero gasPrice (1)`,
      ].filter((line) => !stderr.includes(line)),
    ).toStrictEqual([]);
  });

  it('aborts with exit 1 before the PIN prompt unless the user types exactly "sign"', async () => {
    const json = txJsonWith();
    const card = fakeCard();
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr, contexts, terminal } = await runSign(
      [json, '--signer', card.address],
      [[reader]],
      ['Sign\r', `${pin}\r`],
    );
    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
    expect(stderr).toEndWith(
      `(anything else aborts): ****\n${errorLine('Invalid Confirmation: not an accepted answer')}`,
    );
    expect(stderr).not.toContain('YubiKey user PIN');
    expect(card.headers.filter((header) => header === '00200081' || header === '002A9E9A')).toStrictEqual([]);
    expect(areAllResetAndReleased([reader], contexts)).toBe(true);
    expect(terminal.rawModes).toStrictEqual([true, false]);
  });
});

describe('runSignCommand DELEGATECALL refusal', () => {
  it('refuses a DELEGATECALL dressed up as an ERC-20 transfer before discovery, touching no card', async () => {
    const to = fakeAddress();
    const json = txJsonWith({ operation: 1, to });
    const card = fakeCard();
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr, contexts } = await runSign([json, '--signer', card.address], [[reader]]);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toBe(
      errorLine(
        `DELEGATECALL to ${to} refused: only the canonical Safe MultiSend and MultiSendCallOnly contracts may be ` +
          "DELEGATECALLed, because the target's code runs as the Safe and can take it over",
      ),
    );
    expect(contexts).toStrictEqual([]);
    expect(card.headers).toStrictEqual([]);
  });
});

describe('runSignCommand transaction JSON validation', () => {
  it('refuses an invalid transaction before discovery', async () => {
    const json = txJsonWith({ safeVersion: '1.2.0' });
    const { exitCode, stderr, contexts } = await runSign([json], []);
    expect(exitCode).toBe(1);
    expect(stderr).toStartWith(`${EMOJI.error} Error: Invalid transaction: `);
    expect(stderr).toContain('safeVersion');
    expect(contexts).toStrictEqual([]);
  });

  it('refuses a safeTxHash that does not match before discovery', async () => {
    const json = txJsonWith({ safeTxHash: fakeHash() });
    const { exitCode, stderr, contexts } = await runSign([json], []);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('does not match the hash computed from its fields');
    expect(contexts).toStrictEqual([]);
  });

  it.each<[string, Hex]>([
    ['malformed', '0x0001'],
    ['empty', '0x'],
  ])('refuses a %s MultiSend payload before discovery, touching no card', async (_, payload) => {
    const json = txJsonWith({ to: fakeMultiSendAddress(), data: multiSendData(payload), operation: 1 });
    const card = fakeCard();
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stderr, contexts } = await runSign([json, '--signer', card.address], [[reader]]);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine('Malformed MultiSend payload'));
    expect(contexts).toStrictEqual([]);
    expect(card.headers).toStrictEqual([]);
  });

  it('refuses a duplicate key before discovery', async () => {
    const json = JSON.stringify(transactionJson(fixture));
    const duplicated = json.replace('{', `{"nonce":"${fakeUint()}",`);
    const { exitCode, stderr, contexts } = await runSign([duplicated], []);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine('Duplicate key in transaction JSON: nonce'));
    expect(contexts).toStrictEqual([]);
  });
});
