import type { Hex } from 'viem';
import { fakeCard } from '#src/testing/fake-card.ts';
import { fakePcsc } from '#src/testing/fake-pcsc.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { timing } from '#src/testing/testing.constants.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import type { FakeContext } from '#src/testing/fake-context.ts';
import { areAllResetAndReleased } from '#src/testing/sign-run.ts';
import type { RouteGuard } from '#src/core/router/router.types.ts';
import { GUARD_MESSAGES } from '#src/core/guard/guard.messages.ts';
import { createGuardModule } from '#src/core/guard/guard.module.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import type { GuardModule, SignerAccess } from '#src/core/guard/guard.types.ts';
import { fakePin, fakeHash, fakeWord, fakeBytes, fakeReaderName, fakeReaderNames } from '#src/testing/faker.ts';

/** VERIFY PW1 in mode 81 and in mode 82, as the fake card records the headers. */
const [VERIFY_81, VERIFY_82] = ['00200081', '00200082'];

/** A guarded run: how it ended, what was shown, and the fakes. */
interface GuardedRun {
  readonly exitCode: number;
  readonly stderr: string;
  readonly terminal: FakeTerminal;
  readonly signals: FakeSignals;
  readonly contexts: FakeContext[];
}

/** What a guarded run starts from, besides the command. */
interface GuardedRunOptions {
  /** Readers per connection: discovery, the session, then one per reset. The last set repeats. */
  readonly readerSets: FakeReader[][];
  /** What the person types, one entry per prompt. */
  readonly typed?: readonly string[];
  /** The words after the command's path. */
  readonly args?: readonly string[];
  readonly terminal?: FakeTerminal;
}

/**
 * Runs a command behind one of the guards. Its arguments are valid only when there are none.
 *
 * @param {(guards: GuardModule) => RouteGuard<Access>} pick - Which guard.
 * @param {GuardedRunOptions} options - The readers, the keystrokes and the arguments.
 * @param {(access: Access) => Promise<void>} work - The command.
 *
 * @returns {Promise<GuardedRun>} How it ended.
 */
async function runGuarded<Access>(
  pick: (guards: GuardModule) => RouteGuard<Access>,
  options: GuardedRunOptions,
  work: (access: Access) => Promise<void>,
): Promise<GuardedRun> {
  const { typed = [], args = [], terminal = new FakeTerminal() } = options;
  for (const keys of typed) {
    terminal.willType(keys);
  }
  const signals = new FakeSignals();
  const { factory, contexts } = fakePcsc(...options.readerSets);
  const yubiKey = createYubiKeyModule({ createPcscContext: factory, timing });
  const guards = createGuardModule({ terminal, stdout: new FakeOutput(), stderr: terminal.screen, signals, yubiKey });
  const exitCode = await pick(guards).run(args, {
    check: (words: readonly string[]): void => {
      if (words.length > 0) {
        throw new Error(words.join(' '));
      }
    },
    run: (_args: readonly string[], access: Access): Promise<void> => work(access),
  });
  return { exitCode, stderr: terminal.screen.text, terminal, signals, contexts };
}

/**
 * The PIN checks a card received.
 *
 * @param {FakeCard} card - The card.
 *
 * @returns {string[]} The VERIFY headers, in order.
 */
function verifiesOf(card: FakeCard): string[] {
  return card.headers.filter((header) => header === VERIFY_81 || header === VERIFY_82);
}

/**
 * The guard of a command that signs with the only Ethereum key.
 *
 * @param {GuardModule} guards - The guards.
 *
 * @returns {RouteGuard<SignerAccess>} The guard.
 */
function anySigner(guards: GuardModule): RouteGuard<SignerAccess> {
  return guards.signer(() => ({ signer: undefined, oldFirmware: 'refuse' }));
}

/** Every guard, and the mode its first PIN is verified in. */
const everyGuard: [string, (guards: GuardModule) => RouteGuard<unknown>, string | undefined][] = [
  ['card', (guards: GuardModule): RouteGuard<unknown> => guards.card, VERIFY_82],
  ['proof', (guards: GuardModule): RouteGuard<unknown> => guards.proof, VERIFY_81],
  ['signer', anySigner, VERIFY_82],
  ['bitcoin', (guards: GuardModule): RouteGuard<unknown> => guards.bitcoin, VERIFY_82],
];

describe.each(everyGuard)('the %s guard', (_name, pick, mode) => {
  it('starts the command only once the card accepted the PIN', async () => {
    const card = fakeCard({ wrongPins: 1 });
    const reader = new FakeReader(fakeReaderName(), { card });
    const seen: string[][] = [];

    const run = await runGuarded(
      pick,
      { readerSets: [[reader]], typed: ['y\r', `${fakePin()}\r`, `${fakePin()}\r`] },
      () => {
        seen.push(verifiesOf(card));
        return Promise.resolve();
      },
    );

    expect(run.exitCode).toBe(0);
    expect(seen).toStrictEqual([[mode, mode]]);
    expect(run.terminal.rawModes).toStrictEqual([true, false]);
    expect(run.signals.handlerCount()).toBe(0);
    expect(areAllResetAndReleased([reader], run.contexts)).toBe(true);
  });

  it('never starts the command when the PIN is refused until it is blocked', async () => {
    const card = fakeCard({ wrongPins: 3 });
    const typed = ['y\r', `${fakePin()}\r`, `${fakePin()}\r`, 'yes\r', `${fakePin()}\r`];
    let isStarted = false;

    const run = await runGuarded(pick, { readerSets: [[new FakeReader(fakeReaderName(), { card })]], typed }, () => {
      isStarted = true;
      return Promise.resolve();
    });

    expect(run.exitCode).toBe(1);
    expect(isStarted).toBe(false);
  });

  it('unlocks the card chosen among two, and never sends the PIN to the other', async () => {
    const [first, second] = [fakeCard(), fakeCard()];
    const [nameA = '', nameB = ''] = fakeReaderNames(2);
    const readers = [new FakeReader(nameA, { card: first }), new FakeReader(nameB, { card: second })];

    const run = await runGuarded(pick, { readerSets: [readers], typed: ['2\r', `${fakePin()}\r`] }, () =>
      Promise.resolve(),
    );

    expect(run.exitCode).toBe(0);
    expect([verifiesOf(first), verifiesOf(second)]).toStrictEqual([[], [mode]]);
  });
});

describe.each(everyGuard)('the %s guard, when a run fails', (_name, pick) => {
  it('refuses invalid arguments and a missing terminal before it looks for a YubiKey', async () => {
    const word = fakeWord();
    const invalid = await runGuarded(pick, { readerSets: [[]], args: [word] }, () => Promise.resolve());
    const piped = await runGuarded(pick, { readerSets: [[]], terminal: new FakeTerminal(false) }, () =>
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

    const run = await runGuarded(pick, { readerSets: [[reader]], typed: ['y\r', `${fakePin()}\r`] }, () =>
      Promise.reject(new Error(reason)),
    );

    expect(run.exitCode).toBe(1);
    expect(run.stderr).toEndWith(`${reason}\n`);
    expect(areAllResetAndReleased([reader], run.contexts)).toBe(true);
  });
});

describe('a guard whose card goes away', () => {
  it.each([
    ['only warns when the command had succeeded', 0, (): Promise<void> => Promise.resolve()],
    ['reports only the command’s own error otherwise', 1, (): Promise<void> => Promise.reject(new Error('refused'))],
  ])('%s', async (_name, exitCode, work) => {
    const card = fakeCard();
    const name = fakeReaderName();
    const gone = new FakeReader(name, { card, disconnectError: new Error(fakeWord()) });

    const run = await runGuarded(
      (guards) => guards.card,
      { readerSets: [[new FakeReader(name, { card })], [gone]], typed: ['y\r', `${fakePin()}\r`] },
      work,
    );

    expect(run.exitCode).toBe(exitCode);
    expect(run.stderr.includes(GUARD_MESSAGES.closeFailed)).toBe(exitCode === 0);
  });

  it('resets the card and exits 130 on Ctrl+C while the command runs', async () => {
    const reader = new FakeReader(fakeReaderName(), { card: fakeCard() });
    const terminal = new FakeTerminal();
    const signals: number[] = [];

    const run = await runGuarded(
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

/** How a run of `reviewAndSign` went: the PIN checks and resets seen during the review, and the signatures. */
interface ReviewedRun extends GuardedRun {
  readonly card: FakeCard;
  readonly resetsAtReview: number[];
  readonly signatures: unknown[];
}

/**
 * Signs through a guard that asks for the PIN again after a review.
 *
 * @param {'signer' | 'bitcoin'} kind - Which guard.
 * @param {'accepted' | 'declined' | 'unplugged'} outcome - What happens during the review; the card is unplugged before
 * the person accepts.
 *
 * @returns {Promise<ReviewedRun>} How it went.
 */
async function runReviewed(
  kind: 'signer' | 'bitcoin',
  outcome: 'accepted' | 'declined' | 'unplugged',
): Promise<ReviewedRun> {
  const card = fakeCard();
  const reader = new FakeReader(fakeReaderName(), { card });
  const [resetsAtReview, signatures]: [number[], unknown[]] = [[], []];
  const options = { readerSets: [[reader]], typed: ['y\r', `${fakePin()}\r`, `${fakePin()}\r`] };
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
      throw new Error('declined');
    }
  }
  const hash: Hex = fakeHash();
  const run =
    kind === 'signer'
      ? await runGuarded(anySigner, options, async (access) => {
          signatures.push(await access.reviewAndSign(hash, review));
          await access.configSlot.read();
        })
      : await runGuarded(
          (guards) => guards.bitcoin,
          options,
          async (access) => {
            signatures.push(await access.reviewAndSign([fakeBytes(32)], review));
            await access.configSlot.read();
          },
        );
  return { ...run, card, resetsAtReview, signatures };
}

describe.each(['signer', 'bitcoin'] as const)('reviewAndSign of the %s guard', (kind) => {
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

  it('asks for no second PIN and signs nothing when the review is declined', async () => {
    const { exitCode, card, signatures } = await runReviewed(kind, 'declined');

    expect(exitCode).toBe(1);
    expect(verifiesOf(card)).toStrictEqual([VERIFY_82]);
    expect(signatures).toStrictEqual([]);
  });
});
