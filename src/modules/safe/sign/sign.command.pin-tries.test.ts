import type { Hex } from 'viem';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { errorLine, visiblePrompt } from '#src/testing/screen-text.ts';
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

describe('runSignCommand with a blocked PIN', () => {
  it.each([[[]], [['--i-accept-old-firmware']]])(
    'refuses a blocked PIN at discovery, naming how to unblock it (%p)',
    async (extra) => {
      const card = fakeCard({ pwStatus: '00 7F 7F 7F 00 00 03' });
      const reader = new FakeReader(readerName, { card });
      const { exitCode, stdout, stderr } = await runSign([txJson, ...extra], [[reader]], ['y\r']);
      expect(exitCode).toBe(1);
      expect(stderr).toContain(
        'unavailable: The user PIN is blocked; unblock it with the admin PIN: gpg --card-edit, then admin, passwd and ' +
          'option 2',
      );
      expect(stderr).toEndWith(errorLine(YUBIKEY_MESSAGES.noCompliantKey));
      expect(stdout).toBe('');
    },
  );

  it.each([[[]], [['--i-accept-old-firmware']]])(
    'refuses a blocked PIN before the key choice, the transaction and the confirmation, sending no PIN (%p)',
    async (extra) => {
      const card = fakeCard({ pwStatus: '00 7F 7F 7F 00 00 03' });
      const reader = new FakeReader(readerName, { card });
      const { stderr, contexts } = await runSign([txJson, ...extra], [[reader]], ['y\r']);
      expect(stderr).not.toContain('Use this YubiKey?');
      expect(stderr).not.toContain('Safe transaction to sign');
      expect(stderr).not.toContain('Type "sign"');
      expect(contexts).toHaveLength(1);
      expect(card.verifiedPins).toStrictEqual([]);
      expect(areAllResetAndReleased([reader], contexts)).toBe(true);
    },
  );

  it('refuses a blocked admin PIN with a working user PIN, sending no PIN', async () => {
    const card = fakeCard({ pwStatus: '00 7F 7F 7F 03 00 00' });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr } = await runSign([txJson, '--i-accept-old-firmware'], [[reader]], ['y\r']);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(
      'unavailable: The admin PIN is blocked, so someone may have tried to guess it; the card can only be wiped: run ' +
        'ykwallet setup, which offers to wipe it',
    );
    expect(stderr).toEndWith(errorLine(YUBIKEY_MESSAGES.noCompliantKey));
    expect(card.verifiedPins).toStrictEqual([]);
  });
});

describe('runSignCommand on the last PIN try', () => {
  it('signs on the last try only after "yes"', async () => {
    const card = fakeCard({ pwStatus: '00 7F 7F 7F 01 00 03' });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr } = await runSign(
      [txJson],
      [[reader]],
      ['y\r', 'yes\r', `${pin}\r`, 'sign\r', 'yes\r', `${pin}\r`],
    );
    expect(exitCode).toBe(0);
    expect(await signerOfHash(stdout)).toBe(card.address);
    expect(stderr).toContain(`PIN tries left: 1\n${visiblePrompt('Only 1 PIN try left')}`);
    const verifier = derivePinVerifier(Buffer.from(pin), card.kdf);
    expect(card.verifiedPins).toStrictEqual([verifier, verifier, verifier]);
  });

  it('aborts on the last try without "yes", sending no VERIFY', async () => {
    const card = fakeCard({ pwStatus: '00 7F 7F 7F 01 00 03' });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stderr } = await runSign([txJson], [[reader]], ['y\r', 'ye\r']);
    expect(exitCode).toBe(1);
    expect(stderr).toEndWith('Error: PIN entry aborted by user\n');
    expect(card.verifiedPins).toStrictEqual([]);
  });
});
