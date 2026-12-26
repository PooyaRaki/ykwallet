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
      [`${pin}\r`, 'sign\r', `${pin}\r`],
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

  it('aborts with exit 1 before the second PIN prompt unless the user types exactly "sign"', async () => {
    const json = txJsonWith();
    const card = fakeCard();
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr, contexts, terminal } = await runSign(
      [json, '--signer', card.address],
      [[reader]],
      [`${pin}\r`, 'Sign\r', `${pin}\r`],
    );
    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
    expect(stderr).toEndWith(
      `(anything else aborts): ****\n${errorLine('Invalid Confirmation: not an accepted answer')}`,
    );
    expect(card.headers.filter((header) => header.startsWith('0020'))).toStrictEqual(['00200082']);
    expect(card.headers).not.toContain('002A9E9A');
    expect(areAllResetAndReleased([reader], contexts)).toBe(true);
    expect(terminal.rawModes).toStrictEqual([true, false]);
  });
});

/**
 * Runs the command on a transaction it must refuse before it looks for a YubiKey, so a typing mistake costs no PIN.
 *
 * @param {string} json - The transaction JSON.
 *
 * @returns {Promise<string>} What the screen showed.
 * @throws {Error} If the command does anything but refuse without a card.
 */
async function refusalOf(json: string): Promise<string> {
  const { exitCode, stdout, stderr, contexts } = await runSign([json], [[]]);
  if (exitCode !== 1 || stdout !== '' || contexts.length > 0) {
    throw new Error(`Expected a refusal before any card, got exit code ${exitCode}:\n${stderr}`);
  }
  return stderr;
}

describe('runSignCommand DELEGATECALL refusal', () => {
  it('refuses a DELEGATECALL dressed up as an ERC-20 transfer before any card', async () => {
    const to = fakeAddress();
    expect(await refusalOf(txJsonWith({ operation: 1, to }))).toBe(
      errorLine(
        `DELEGATECALL to ${to} refused: only the canonical Safe MultiSend and MultiSendCallOnly contracts may be ` +
          "DELEGATECALLed, because the target's code runs as the Safe and can take it over",
      ),
    );
  });
});

describe('runSignCommand transaction JSON validation', () => {
  it('refuses an invalid transaction before any card', async () => {
    const refusal = await refusalOf(txJsonWith({ safeVersion: '1.2.0' }));
    expect(refusal).toStartWith(`${EMOJI.error} Error: Invalid transaction: `);
    expect(refusal).toContain('safeVersion');
  });

  it('refuses a safeTxHash that does not match before any card', async () => {
    const refusal = await refusalOf(txJsonWith({ safeTxHash: fakeHash() }));
    expect(refusal).toStartWith(EMOJI.error);
    expect(refusal).toContain('does not match the hash computed from its fields');
  });

  it.each<[string, Hex]>([
    ['malformed', '0x0001'],
    ['empty', '0x'],
  ])('refuses a %s MultiSend payload before any card', async (_, payload) => {
    const json = txJsonWith({ to: fakeMultiSendAddress(), data: multiSendData(payload), operation: 1 });
    expect(await refusalOf(json)).toBe(errorLine('Malformed MultiSend payload'));
  });

  it('refuses text that is not JSON before any card', async () => {
    expect(await refusalOf('{"to":')).toStartWith(`${EMOJI.error} Error: Transaction is not valid JSON`);
  });

  it('refuses a duplicate key before any card', async () => {
    const duplicated = `{"nonce":"${fakeUint()}",${JSON.stringify(transactionJson(fixture)).slice(1)}`;
    expect(await refusalOf(duplicated)).toBe(errorLine('Duplicate key in transaction JSON: nonce'));
  });
});
