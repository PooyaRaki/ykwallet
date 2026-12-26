import type { Hex } from 'viem';
import { fakeCard } from '#src/testing/fake-card.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { fakePin, fakeReaderName, fakeSafeTxFixture } from '#src/testing/faker.ts';
import { runSign, signerOf, areAllResetAndReleased } from '#src/testing/sign-run.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

const txJson = JSON.stringify(transactionJson(fixture));
const { hash } = parseSigningRequest(txJson);
const readerName = fakeReaderName();
const pin = fakePin();

/**
 * Recovers the signer of the signature printed on stdout, for {@link hash}.
 *
 * @param {string} stdout - What the command printed on stdout.
 *
 * @returns {Promise<Hex | undefined>} The recovered address, or undefined.
 */
function signerOfHash(stdout: string): Promise<Hex | undefined> {
  return signerOf(stdout, hash);
}

describe('runSignCommand card policy', () => {
  it('refuses a card that violates the policy at discovery, listing why', async () => {
    const card = fakeCard({ uif: '00 20' });
    const { exitCode, stdout, stderr } = await runSign(
      [txJson, '--signer', card.address],
      [[new FakeReader(readerName, { card })]],
    );
    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
    expect(stderr).toContain(`  -) ${EMOJI.unavailable} unavailable: card policy: Signature touch policy is off`);
    expect(stderr).toEndWith(errorLine(YUBIKEY_MESSAGES.noCompliantKey));
  });

  it('refuses a card that violates the policy without opening a session or asking for the PIN', async () => {
    const card = fakeCard({ uif: '00 20' });
    const reader = new FakeReader(readerName, { card });
    const { stderr, terminal, contexts } = await runSign([txJson, '--signer', card.address], [[reader]]);
    expect(terminal.rawModes).toStrictEqual([true, false]);
    expect(stderr).not.toContain('YubiKey user PIN');
    expect(contexts).toHaveLength(1);
    expect(card.verifiedPins).toStrictEqual([]);
    expect(areAllResetAndReleased([reader], contexts)).toBe(true);
  });

  it('refuses old firmware at discovery without the override, naming it', async () => {
    const card = fakeCard({ firmware: '05 04 03' });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stderr } = await runSign([txJson], [[reader]]);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('Firmware 5.4.3 is vulnerable to EUCLEAK');
    expect(stderr).toContain('(override with --i-accept-old-firmware)');
    expect(stderr).not.toContain(`${EMOJI.alert} WARNING`);
  });

  it('signs old firmware with a loud warning when the override is given', async () => {
    const card = fakeCard({ firmware: '05 04 03' });
    const reader = new FakeReader(readerName, { card });
    const args = [txJson, '--signer', card.address, '--i-accept-old-firmware'];
    const { exitCode, stdout, stderr } = await runSign(args, [[reader]], [`${pin}\r`, 'sign\r', `${pin}\r`]);
    expect(exitCode).toBe(0);
    expect(await signerOfHash(stdout)).toBe(card.address);
    const review = stderr.indexOf('Safe transaction to sign');
    expect(review).toBeGreaterThan(0);
    expect(stderr.indexOf(`${EMOJI.alert} WARNING`)).toBeGreaterThan(0);
    expect(stderr.indexOf(`${EMOJI.alert} WARNING`)).toBeLessThan(review);
  });
});

describe('runSignCommand without the KDF', () => {
  const kdfOff: Buffer = hexBytes('81 01 00');

  it('refuses a card without the KDF before asking for the PIN', async () => {
    const card = fakeCard({ kdfDo: kdfOff });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr } = await runSign([txJson, '--signer', card.address], [[reader]]);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain('unavailable: card policy: PIN hashing (KDF) is off');
    expect(card.verifiedPins).toStrictEqual([]);
  });

  it('refuses a card without the KDF even with the old-firmware override, sending no PIN', async () => {
    const card = fakeCard({ kdfDo: kdfOff });
    const reader = new FakeReader(readerName, { card });
    const args = [txJson, '--signer', card.address, '--i-accept-old-firmware'];
    const { exitCode, stdout, stderr } = await runSign(args, [[reader]], [`${pin}\r`, 'sign\r', `${pin}\r`]);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toEndWith(errorLine(YUBIKEY_MESSAGES.noCompliantKey));
    expect(card.verifiedPins).toStrictEqual([]);
  });
});
