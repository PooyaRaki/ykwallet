import { recoverAddress } from 'viem';
import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { openFakeCard } from '#src/testing/open-fake-card.ts';
import { unlockWithPin } from '#src/core/yubikey/pin-unlock.ts';
import { fakePin, fakeHash, fakeBytes } from '#src/testing/faker.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { signHash, signDigests } from '#src/core/yubikey/card-signing.ts';
import { failureOf, runPrompt, successOf } from '#src/testing/prompt-run.ts';
import { readKeyIdentity, readBitcoinIdentity } from '#src/core/card/card-identity.ts';

describe('signHash', () => {
  it('announces the touch and returns a signature of the card', async () => {
    const card = fakeCard();
    const hash = fakeHash();
    const session = await openFakeCard(card, readKeyIdentity);

    const run = await runPrompt([`${fakePin()}\r`], async (io) => {
      await unlockWithPin(session, 'signature', io);
      return await signHash(session, hash, io);
    });

    expect(await recoverAddress({ hash, signature: successOf(run) })).toBe(card.address);
    expect(run.screen).toContain(YUBIKEY_MESSAGES.touchRequest);
  });

  it('is refused by the card without a PIN, and again after one signature', async () => {
    const session = await openFakeCard(fakeCard(), readKeyIdentity);
    const locked = await runPrompt([], (io) => signHash(session, fakeHash(), io));
    const second = await runPrompt([`${fakePin()}\r`], async (io) => {
      await unlockWithPin(session, 'signature', io);
      await signHash(session, fakeHash(), io);
      return await signHash(session, fakeHash(), io);
    });

    expect([locked, second].map((run) => asError(failureOf(run)).message)).toStrictEqual([
      expect.stringContaining('SW=6982'),
      expect.stringContaining('SW=6982'),
    ]);
  });
});

describe('signDigests', () => {
  it.each([1, 3])('signs %d digests after one PIN, naming each touch', async (count) => {
    const session = await openFakeCard(fakeCard(), readBitcoinIdentity);
    const digests = faker.helpers.multiple(() => fakeBytes(32), { count });

    const run = await runPrompt([`${fakePin()}\r`], async (io) => {
      await unlockWithPin(session, 'other', io);
      return await signDigests(session, digests, io);
    });

    expect(successOf(run)).toHaveLength(count);
    const numbered = digests.map((_, index) => YUBIKEY_MESSAGES.touchRequestOf(index + 1, count));
    const notices = count === 1 ? [YUBIKEY_MESSAGES.touchRequest] : numbered;
    expect(notices.filter((notice) => !run.screen.includes(notice))).toStrictEqual([]);
  });

  it('is refused by the card without a PIN', async () => {
    const session = await openFakeCard(fakeCard(), readBitcoinIdentity);

    const run = await runPrompt([], (io) => signDigests(session, [fakeBytes(32)], io));

    expect(asError(failureOf(run)).message).toContain('SW=6982');
  });
});
