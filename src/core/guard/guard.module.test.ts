import type { Hex } from 'viem';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { verifiesOf } from '#src/testing/verifies-of.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import type { GuardRun } from '#src/testing/guard-run.types.ts';
import type { GuardModule } from '#src/core/guard/guard.types.ts';
import { areAllResetAndReleased } from '#src/testing/sign-run.ts';
import type { RouteGuard } from '#src/core/router/router.types.ts';
import { GUARD_MESSAGES } from '#src/core/guard/guard.messages.ts';
import { anySigner, runBehindGuard } from '#src/testing/guard-run.ts';
import { VERIFY_81, VERIFY_82 } from '#src/testing/testing.constants.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import {
  fakePin,
  fakeHash,
  fakeWord,
  fakeBytes,
  fakeApiKey,
  fakeScalar,
  fakeReaderName,
  fakeReaderNames,
} from '#src/testing/faker.ts';

/** Every guard, and the modes its first PIN is verified in, in order. */
const everyGuard: [string, (guards: GuardModule) => RouteGuard<unknown>, string[]][] = [
  ['card', (guards: GuardModule): RouteGuard<unknown> => guards.card, [VERIFY_82]],
  ['proof', (guards: GuardModule): RouteGuard<unknown> => guards.proof, [VERIFY_81, VERIFY_82]],
  ['signer', anySigner, [VERIFY_82]],
  ['bitcoin', (guards: GuardModule): RouteGuard<unknown> => guards.bitcoin, [VERIFY_82]],
];

describe.each(everyGuard)('the %s guard', (_name, pick, modes) => {
  it('starts the command only once the card accepted the PIN', async () => {
    const card = fakeCard({ wrongPins: 1 });
    const reader = new FakeReader(fakeReaderName(), { card });
    const seen: string[][] = [];

    const run = await runBehindGuard(
      pick,
      { readerSets: [[reader]], typed: ['y\r', `${fakePin()}\r`, `${fakePin()}\r`] },
      () => {
        seen.push(verifiesOf(card));
        return Promise.resolve();
      },
    );

    expect(run.exitCode).toBe(0);
    expect(seen).toStrictEqual([[...modes.slice(0, 1), ...modes]]);
    expect(run.terminal.rawModes).toStrictEqual([true, false]);
    expect(run.signals.handlerCount()).toBe(0);
    expect(areAllResetAndReleased([reader], run.contexts)).toBe(true);
  });

  it('never starts the command when the PIN is refused until it is blocked', async () => {
    const card = fakeCard({ wrongPins: 3 });
    const typed = ['y\r', `${fakePin()}\r`, `${fakePin()}\r`, 'yes\r', `${fakePin()}\r`];
    let isStarted = false;

    const run = await runBehindGuard(
      pick,
      { readerSets: [[new FakeReader(fakeReaderName(), { card })]], typed },
      () => {
        isStarted = true;
        return Promise.resolve();
      },
    );

    expect(run.exitCode).toBe(1);
    expect(isStarted).toBe(false);
  });

  it('unlocks the card chosen among two, and never sends the PIN to the other', async () => {
    const [first, second] = [fakeCard(), fakeCard()];
    const [nameA = '', nameB = ''] = fakeReaderNames(2);
    const readers = [new FakeReader(nameA, { card: first }), new FakeReader(nameB, { card: second })];

    const run = await runBehindGuard(pick, { readerSets: [readers], typed: ['2\r', `${fakePin()}\r`] }, () =>
      Promise.resolve(),
    );

    expect(run.exitCode).toBe(0);
    expect([verifiesOf(first), verifiesOf(second)]).toStrictEqual([[], modes]);
  });
});

describe.each(everyGuard)('the %s guard, when a run fails', (_name, pick) => {
  it('refuses invalid arguments and a missing terminal before it looks for a YubiKey', async () => {
    const word = fakeWord();
    const invalid = await runBehindGuard(pick, { readerSets: [[]], args: [word] }, () => Promise.resolve());
    const piped = await runBehindGuard(pick, { readerSets: [[]], terminal: new FakeTerminal(false) }, () =>
      Promise.resolve(),
    );

    expect([invalid.exitCode, piped.exitCode]).toStrictEqual([1, 1]);
    expect(invalid.stderr).toContain(word);
    expect(piped.stderr).toContain(TERMINAL_MESSAGES.notTty);
    expect([...invalid.contexts, ...piped.contexts]).toStrictEqual([]);
  });

  it('resets the card and reports the error when the command fails', async () => {
    const reader = new FakeReader(fakeReaderName(), { card: fakeCard() });
    const reason = fakeWord();

    const run = await runBehindGuard(pick, { readerSets: [[reader]], typed: ['y\r', `${fakePin()}\r`] }, () =>
      Promise.reject(new Error(reason)),
    );

    expect(run.exitCode).toBe(1);
    expect(run.stderr).toEndWith(`${reason}\n`);
    expect(areAllResetAndReleased([reader], run.contexts)).toBe(true);
  });
});

describe.each(everyGuard)('the %s guard, with two YubiKeys that hold the same keys', (kind, pick) => {
  it('lets only a command that uses neither key choose between them', async () => {
    const keys = { privateKey: fakeScalar(), authPrivateKey: fakeScalar() };
    const readers = fakeReaderNames(2).map((name) => new FakeReader(name, { card: fakeCard(keys) }));

    const run = await runBehindGuard(pick, { readerSets: [readers], typed: ['2\r', `${fakePin()}\r`] }, () =>
      Promise.resolve(),
    );

    expect(run.exitCode).toBe(kind === 'card' ? 0 : 1);
    expect(run.stderr.includes(YUBIKEY_MESSAGES.duplicateIdentity)).toBe(kind !== 'card');
  });
});

describe('a guard whose card goes away', () => {
  it.each([
    ['only warns when the command had succeeded', undefined],
    ['reports only the command’s own error otherwise', fakeWord()],
  ])('%s', async (_name, reason) => {
    const card = fakeCard();
    const name = fakeReaderName();
    const gone = new FakeReader(name, { card, disconnectError: new Error(fakeWord()) });

    const run = await runBehindGuard(
      (guards) => guards.card,
      { readerSets: [[new FakeReader(name, { card })], [gone]], typed: ['y\r', `${fakePin()}\r`] },
      () => (reason === undefined ? Promise.resolve() : Promise.reject(new Error(reason))),
    );

    expect(run.exitCode).toBe(reason === undefined ? 0 : 1);
    expect(run.stderr).toEndWith(`${reason ?? GUARD_MESSAGES.closeFailed}\n`);
    expect(run.stderr.includes(GUARD_MESSAGES.closeFailed)).toBe(reason === undefined);
  });

  it('resets the card and exits 130 on Ctrl+C while the command runs', async () => {
    const reader = new FakeReader(fakeReaderName(), { card: fakeCard() });
    const terminal = new FakeTerminal();
    const signals: number[] = [];

    const run = await runBehindGuard(
      (guards) => guards.card,
      { readerSets: [[reader]], typed: ['y\r', `${fakePin()}\r`], terminal },
      async () => {
        terminal.type('\u0003');
        await new Promise((resolve) => {
          setTimeout(resolve, 0);
        });
        signals.push(reader.disconnectCount);
      },
    );

    expect(run.signals.exitCodes).toStrictEqual([130]);
    expect(signals).toStrictEqual([2]);
    expect(areAllResetAndReleased([reader], run.contexts)).toBe(true);
  });
});

/** How a review goes: `unplugged` takes the card out before the person accepts, `unlocked` fails to lock it before. */
type ReviewOutcome = 'accepted' | 'declined' | 'unplugged' | 'unlocked';

/** How a run of a wallet's `sign` went: the PIN checks and resets seen during the review, and the signatures. */
interface ReviewedRun extends GuardRun {
  readonly card: FakeCard;
  readonly resetsAtReview: number[];
  readonly signatures: unknown[];
}

/**
 * Signs through a guard that asks for the PIN again after a review.
 *
 * @param {'signer' | 'bitcoin'} kind - Which guard.
 * @param {ReviewOutcome} outcome - What happens to the review.
 *
 * @returns {Promise<ReviewedRun>} How it went.
 */
async function runReviewed(kind: 'signer' | 'bitcoin', outcome: ReviewOutcome): Promise<ReviewedRun> {
  const card = fakeCard();
  const reader = new FakeReader(fakeReaderName(), { card });
  const stuck = new FakeReader(reader.name, { card, disconnectError: new Error(fakeWord()) });
  const [resetsAtReview, signatures]: [number[], unknown[]] = [[], []];
  const options = {
    readerSets: [[reader], [outcome === 'unlocked' ? stuck : reader]],
    typed: ['y\r', `${fakePin()}\r`, `${fakePin()}\r`],
  };
  /**
   * Notes how often the card was reset by the time the person reviews.
   *
   * @throws {Error} When the review is to be declined.
   */
  async function review(): Promise<void> {
    resetsAtReview.push(reader.disconnectCount);
    reader.connected = outcome !== 'unplugged';
    await Promise.resolve();
    if (outcome === 'declined') {
      throw new Error(fakeWord());
    }
  }
  const hash: Hex = fakeHash();
  const run =
    kind === 'signer'
      ? await runBehindGuard(anySigner, options, async (wallet) => {
          signatures.push(await wallet.sign(hash, review));
          await wallet.settings.setApiKey(fakeApiKey());
        })
      : await runBehindGuard(
          (guards) => guards.bitcoin,
          options,
          async (wallet) => {
            signatures.push(await wallet.sign([fakeBytes(32)], review));
            await wallet.settings.setApiKey(fakeApiKey());
          },
        );
  return { ...run, card, resetsAtReview, signatures };
}

describe.each(['signer', 'bitcoin'] as const)('a wallet of the %s guard, when it signs', (kind) => {
  it('locks the card before the review, then asks for the PIN again and signs', async () => {
    const { exitCode, stderr, card, resetsAtReview, signatures } = await runReviewed(kind, 'accepted');

    expect(exitCode).toBe(0);
    // One disconnect ended discovery, the other locked the card.
    expect(resetsAtReview).toStrictEqual([2]);
    expect(stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(3);
    expect(verifiesOf(card)).toStrictEqual(
      kind === 'signer' ? [VERIFY_82, VERIFY_81, VERIFY_82] : [VERIFY_82, VERIFY_82],
    );
    expect(signatures).toHaveLength(1);
  });

  it('asks for no second PIN when the card went away during the review', async () => {
    const { exitCode, stderr, card, signatures } = await runReviewed(kind, 'unplugged');

    expect(exitCode).toBe(1);
    expect(stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(2);
    expect(verifiesOf(card)).toStrictEqual([VERIFY_82]);
    expect(signatures).toStrictEqual([]);
  });

  it('shows no review and signs nothing when the card could not be locked', async () => {
    const { exitCode, card, resetsAtReview, signatures } = await runReviewed(kind, 'unlocked');

    expect(exitCode).toBe(1);
    expect(resetsAtReview).toStrictEqual([]);
    expect(verifiesOf(card)).toStrictEqual([VERIFY_82]);
    expect(signatures).toStrictEqual([]);
  });

  it('asks for no second PIN and signs nothing when the review is declined', async () => {
    const { exitCode, card, signatures } = await runReviewed(kind, 'declined');

    expect(exitCode).toBe(1);
    expect(verifiesOf(card)).toStrictEqual([VERIFY_82]);
    expect(signatures).toStrictEqual([]);
  });
});
