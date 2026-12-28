import { faker } from '@faker-js/faker';
import { loaderOf } from '#src/testing/loader-of.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import type { Run } from '#src/testing/testing.types.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { cardInReader } from '#src/testing/setup-run.ts';
import { runGuarded } from '#src/testing/guarded-run.ts';
import { parseKdfDo } from '#src/core/openpgp/card-data.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { withAllocations } from '#src/testing/prompt-run.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import type { GroupRoute } from '#src/core/router/router.types.ts';
import { PIN_RESET_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { createConfigRoute } from '#src/modules/config/config.route.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { DEFAULT_USER_PIN } from '#src/core/openpgp/openpgp.constants.ts';
import { createKdfDo, derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';
import { createConfigCommandsModule } from '#src/modules/config/config.module.ts';
import type { GuardedApp, GuardedRunSetup } from '#src/testing/run-fakes.types.ts';
import type { SetupCardInReader, FakeSetupCardOptions } from '#src/testing/testing.types.ts';
import {
  fakeFlag,
  fakeBytes,
  fakeNewPin,
  fakePublicKey,
  fakeReaderNames,
  fakeForeignPoint,
} from '#src/testing/faker.ts';

/** The headers of the commands that check the admin PIN and set the user PIN. */
const VERIFY_ADMIN = '00200083';
const RESET_USER_PIN = '002C0281';

/**
 * A card set up with PIN hashing and a random admin PIN, its user PIN blocked.
 *
 * @param {FakeSetupCardOptions} [options] - Settings that differ.
 * @param {string} [readerName] - The reader's name (default: a random one).
 *
 * @returns {SetupCardInReader} The card and its reader.
 */
function blockedCard(options: FakeSetupCardOptions = {}, readerName?: string): SetupCardInReader {
  return cardInReader(
    {
      adminPin: Buffer.from(fakeNewPin('admin')),
      kdfDo: createKdfDo(fakeBytes).encoded,
      publicKey: fakePublicKey(),
      userPinTries: 0,
      ...options,
    },
    readerName,
  );
}

/**
 * A card with a blocked user PIN and an empty signature slot.
 *
 * @returns {SetupCardInReader} The card and its reader.
 */
function emptyBlockedCard(): SetupCardInReader {
  const adminPin = Buffer.from(fakeNewPin('admin'));
  return cardInReader({ adminPin, kdfDo: createKdfDo(fakeBytes).encoded, userPinTries: 0 });
}

/**
 * The right admin PIN, then one new user PIN typed twice.
 *
 * @param {Buffer} adminPin - The card's admin PIN.
 *
 * @returns {string[]} The keystrokes for the three prompts.
 */
function goodAnswers(adminPin: Buffer): string[] {
  const newPin = fakeNewPin('user');
  return [`${adminPin}\r`, `${newPin}\r`, `${newPin}\r`];
}

/**
 * An admin PIN that is not the card's, then Enter.
 *
 * @param {Buffer} adminPin - The card's admin PIN.
 *
 * @returns {string} The keystrokes.
 */
function wrongAdminPin(adminPin: Buffer): string {
  const pin = fakeNewPin('admin');
  return pin === adminPin.toString() ? wrongAdminPin(adminPin) : `${pin}\r`;
}

/**
 * Builds the `config` group as the app does.
 *
 * @param {GuardedApp} app - The guards and stdout.
 *
 * @returns {GroupRoute} The group, its commands guarded.
 */
function configRoute({ guards, stdout }: GuardedApp): GroupRoute {
  const module = createConfigCommandsModule({ stdout });
  return createConfigRoute(loaderOf(module), loaderOf(guards.card), loaderOf(guards.blockedPin));
}

/**
 * Runs `ykwallet config unblock-pin`.
 *
 * @param {GuardedRunSetup} setup - The readers, the keystrokes and the fakes.
 * @param {readonly string[]} [args] - The arguments after its name.
 *
 * @returns {Promise<Run>} How it ended.
 */
async function runUnblock(setup: GuardedRunSetup, args: readonly string[] = []): Promise<Run> {
  return await runGuarded(configRoute, ['config', 'unblock-pin', ...args], setup);
}

/**
 * The headers of the PIN commands a card received.
 *
 * @param {SetupCardInReader} inReader - The card.
 *
 * @returns {string[]} The admin PIN checks and the user PIN writes, in order.
 */
function pinCommands({ card }: SetupCardInReader): string[] {
  return card.headers.filter((header) => header === VERIFY_ADMIN || header === RESET_USER_PIN);
}

describe('ykwallet config unblock-pin', () => {
  it('sets a new user PIN, all its tries back, and says so', async () => {
    const { card, reader } = blockedCard();
    const newPin = fakeNewPin('user');
    const typed = ['y\r', `${card.adminPin}\r`, `${newPin}\r`, `${newPin}\r`];

    const { exitCode, stdout } = await runUnblock({ readerSets: [[reader]], typed });

    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 0, stdout: `${CONFIG_COMMAND_MESSAGES.pinUnblocked}\n` });
    expect(card.state.userPinTries).toBe(3);
    expect(card.state.userVerifier).toStrictEqual(derivePinVerifier(Buffer.from(newPin), parseKdfDo(card.state.kdfDo)));
  });

  it('sends nothing but the two PIN commands, shows neither PIN, and locks the card', async () => {
    const blocked = blockedCard();
    const [adminPin, newPin] = [blocked.card.adminPin.toString(), fakeNewPin('user')];
    const typed = ['y\r', `${adminPin}\r`, `${newPin}\r`, `${newPin}\r`];

    const run = await runUnblock({ readerSets: [[blocked.reader]], typed });

    expect(pinCommands(blocked)).toStrictEqual([VERIFY_ADMIN, RESET_USER_PIN]);
    expect(run.allowlists).toStrictEqual([PIN_RESET_COMMANDS]);
    expect([adminPin, newPin].filter((pin) => run.stderr.includes(pin))).toStrictEqual([]);
    expect(blocked.reader.connected).toBe(false);
  });

  it('leaves no copy of either PIN in memory', async () => {
    const { card, reader } = blockedCard();
    const [adminPin, newPin] = [card.adminPin.toString(), fakeNewPin('user')];
    const typed = ['y\r', `${adminPin}\r`, `${newPin}\r`, `${newPin}\r`];

    const { buffers } = await withAllocations(() => runUnblock({ readerSets: [[reader]], typed }));

    expect(buffers.some((buffer) => buffer.includes(newPin) || buffer.includes(adminPin))).toBe(false);
  });

  it('asks for the new PIN again when it is the factory PIN or the two entries differ', async () => {
    const { card, reader } = blockedCard();
    const newPin = fakeNewPin('user');
    const factory = [`${DEFAULT_USER_PIN}\r`, `${DEFAULT_USER_PIN}\r`];
    const different = [`${newPin}\r`, `${fakeNewPin('admin')}\r`];
    const typed = ['y\r', `${card.adminPin}\r`, ...factory, ...different, `${newPin}\r`, `${newPin}\r`];

    const run = await runUnblock({ readerSets: [[reader]], typed });

    expect(run.exitCode).toBe(0);
    expect(run.stderr).toContain(CARD_MESSAGES.newPinIsFactory(CARD_MESSAGES.pinName.user));
    expect(run.stderr).toContain(TERMINAL_MESSAGES.entriesDiffer);
  });
});

describe('ykwallet config unblock-pin with a wrong admin PIN', () => {
  it('asks again, with the tries left', async () => {
    const { card, reader } = blockedCard();
    const newPin = fakeNewPin('user');
    const typed = ['y\r', wrongAdminPin(card.adminPin), `${card.adminPin}\r`, `${newPin}\r`, `${newPin}\r`];

    const run = await runUnblock({ readerSets: [[reader]], typed });

    expect(run.exitCode).toBe(0);
    expect(run.stderr).toContain(CARD_MESSAGES.wrongAdminPin);
    expect(run.stderr).toContain(`${CARD_MESSAGES.adminTriesLabel}: 2\n`);
  });

  it('asks for "yes" before the last try, and spends none on another answer', async () => {
    const blocked = blockedCard({ adminPinTries: 1 });

    const run = await runUnblock({ readerSets: [[blocked.reader]], typed: ['y\r', '\r'] });

    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain('Only 1 admin PIN try left');
    expect(run.stderr).toEndWith(errorLine(YUBIKEY_MESSAGES.pinEntryAborted));
    expect(pinCommands(blocked)).toStrictEqual([]);
    expect(blocked.card.state.adminPinTries).toBe(1);
  });

  it('stops once the admin PIN is blocked too, setting no PIN', async () => {
    const blocked = blockedCard({ adminPinTries: 1 });
    const typed = ['y\r', 'yes\r', wrongAdminPin(blocked.card.adminPin)];

    const run = await runUnblock({ readerSets: [[blocked.reader]], typed });

    expect(run.exitCode).toBe(1);
    expect(run.stderr).toEndWith(errorLine(CARD_MESSAGES.bothPinsBlocked));
    expect(pinCommands(blocked)).toStrictEqual([VERIFY_ADMIN]);
  });
});

describe('ykwallet config unblock-pin on any card', () => {
  it.each<{ name: string; options: FakeSetupCardOptions; label: string }>([
    {
      name: 'holds a key of another kind, such as a GPG key',
      options: { readBackPublicKey: fakeForeignPoint() },
      label: YUBIKEY_MESSAGES.keyOnCardLabel,
    },
    { name: 'holds no Ethereum key', options: {}, label: YUBIKEY_MESSAGES.emptySlotLabel },
  ])('unblocks a card whose signature slot $name', async ({ options, label }) => {
    const isEmpty = options.readBackPublicKey === undefined;
    const { card, reader } = isEmpty ? emptyBlockedCard() : blockedCard(options);

    const run = await runUnblock({ readerSets: [[reader]], typed: ['y\r', ...goodAnswers(card.adminPin)] });

    expect(run.exitCode).toBe(0);
    expect(run.stderr).toContain(label);
    expect(card.state.userPinTries).toBe(3);
  });

  it('lets the user choose between two cards with the same key, and sends the PINs only to that one', async () => {
    const shared = { publicKey: fakePublicKey(), adminPin: Buffer.from(fakeNewPin('admin')) };
    const cards = fakeReaderNames(2).map((name) => blockedCard(shared, name));
    const typed = ['2\r', ...goodAnswers(shared.adminPin)];

    const run = await runUnblock({ readerSets: [cards.map(({ reader }) => reader)], typed });

    expect(run.exitCode).toBe(0);
    expect(run.stderr).not.toContain(YUBIKEY_MESSAGES.duplicateIdentity);
    expect(cards.map(pinCommands)).toStrictEqual([[], [VERIFY_ADMIN, RESET_USER_PIN]]);
  });

  it('offers only the card with the blocked PIN when two are connected', async () => {
    const [first, second] = faker.helpers.shuffle(fakeReaderNames(2));
    const blocked = blockedCard({}, first);
    const working = blockedCard({ userPinTries: faker.number.int({ min: 1, max: 3 }) }, second);
    const readerSets = [[working.reader, blocked.reader]];

    const run = await runUnblock({ readerSets, typed: ['y\r', ...goodAnswers(blocked.card.adminPin)] });

    expect(run.exitCode).toBe(0);
    expect(run.stderr).toContain(YUBIKEY_MESSAGES.unavailable(YUBIKEY_MESSAGES.pinNotBlocked));
    expect(pinCommands(working)).toStrictEqual([]);
  });

  it('refuses a card swapped after it was chosen', async () => {
    const [chosen, other] = [blockedCard(), blockedCard()];
    const swapped = new FakeReader(chosen.reader.name, { card: other.card });

    const run = await runUnblock({ readerSets: [[chosen.reader], [swapped]], typed: ['y\r'] });

    expect(run.stderr).toEndWith(errorLine(YUBIKEY_MESSAGES.keyChanged(chosen.reader.name)));
    expect(pinCommands(other)).toStrictEqual([]);
  });
});

describe('ykwallet config unblock-pin refusals', () => {
  it.each<{ name: string; card: () => SetupCardInReader; message: string }>([
    {
      name: 'whose user PIN still has tries',
      card: (): SetupCardInReader => blockedCard({ userPinTries: faker.number.int({ min: 1, max: 3 }) }),
      message: YUBIKEY_MESSAGES.pinNotBlocked,
    },
    {
      name: 'whose admin PIN is blocked too',
      card: (): SetupCardInReader => blockedCard({ adminPinTries: 0 }),
      message: CARD_MESSAGES.bothPinsBlocked,
    },
    {
      name: 'without PIN hashing',
      card: (): SetupCardInReader => cardInReader({ userPinTries: 0 }),
      message: CARD_MESSAGES.pinBlockedKdfOff,
    },
  ])('lists a card $name as unavailable, and opens no session', async ({ card, message }) => {
    const blocked = card();

    const run = await runUnblock({ readerSets: [[blocked.reader]] });

    expect({ exitCode: run.exitCode, stdout: run.stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
    expect(run.stderr).toContain(YUBIKEY_MESSAGES.unavailable(message));
    expect(run.stderr).toEndWith(errorLine(YUBIKEY_MESSAGES.nothingToUnblock));
    expect(run.contexts).toHaveLength(1);
  });

  it('changes nothing when the new PIN is cancelled, and locks the card', async () => {
    const blocked = blockedCard();
    const typed = ['y\r', `${blocked.card.adminPin}\r`, '\u0003'];

    const run = await runUnblock({ readerSets: [[blocked.reader]], typed });

    expect(run.exitCode).toBe(130);
    expect(run.stdout).toBe('');
    expect(blocked.card.state.userPinTries).toBe(0);
    expect(blocked.reader.connected).toBe(false);
  });

  it('says it failed when the card refuses the new PIN', async () => {
    const { card, reader } = blockedCard({ failOn: RESET_USER_PIN });
    const newPin = fakeNewPin('user');
    const typed = ['y\r', `${card.adminPin}\r`, `${newPin}\r`, `${newPin}\r`];

    const run = await runUnblock({ readerSets: [[reader]], typed });

    expect({ exitCode: run.exitCode, stdout: run.stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
  });

  it.each([[fakeFlag()], [faker.word.noun()]])('refuses the argument %s, before any card', async (argument) => {
    const run = await runUnblock({ readerSets: [[blockedCard().reader]] }, [argument]);
    expect(run.exitCode).toBe(1);
    expect(run.contexts).toStrictEqual([]);
  });

  it('is refused without a terminal, before any card', async () => {
    const fakes = { terminal: new FakeTerminal(false) };
    const run = await runUnblock({ readerSets: [[blockedCard().reader]], fakes });
    expect(run.exitCode).toBe(1);
    expect(run.contexts).toStrictEqual([]);
  });
});
