import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { fakeYubiKeys } from '#src/testing/fake-yubikeys.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import type { ConfigKeySlot } from '#src/core/config/config.types.ts';
import { CONFIG_KEY_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { recordingSessions } from '#src/testing/recording-sessions.ts';
import { runPrompt, withAllocations } from '#src/testing/prompt-run.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { createConfigKeyStore } from '#src/core/yubikey/config-key-store.ts';
import type { PromptIo, PromptContext } from '#src/core/terminal/terminal.types.ts';
import { fakePin, fakeScalar, fakeSerial, fakeConfigKeyRecord } from '#src/testing/faker.ts';

/** VERIFY PW1 in mode 82, as the fake card records the header. */
const VERIFY_82 = '00200082';

/** SELECT, as the fake card records the header. */
const SELECT = '00A40400';

/**
 * A context for a command already in an interactive phase, with a guard that does nothing.
 *
 * @param {PromptIo} io - The phase's terminal and stderr.
 *
 * @returns {PromptContext} The context to pass to the store.
 */
function contextOf(io: PromptIo): PromptContext {
  return { io, guard: (): (() => void) => (): void => undefined };
}

/**
 * Opens DO 0103 of a card through the store inside a scripted interactive phase.
 *
 * @param {readonly FakeCard[]} cards - The connected cards.
 * @param {string | undefined} serial - The card asked for, or `undefined` to let the person pick.
 * @param {readonly string[]} typed - What the person types, in order.
 * @param {(slot: ConfigKeySlot) => Promise<T>} work - What to do with the unlocked slot.
 *
 * @returns {Promise<{ settled: PromiseSettledResult<T>; screen: string }>} How it ended and what was shown.
 */
async function openWith<T>(
  cards: readonly FakeCard[],
  serial: string | undefined,
  typed: readonly string[],
  work: (slot: ConfigKeySlot) => Promise<T>,
): Promise<{ settled: PromiseSettledResult<T>; screen: string }> {
  const io = { terminal: new FakeTerminal(false), stderr: new FakeTerminal().screen, signals: new FakeSignals() };
  const store = createConfigKeyStore({ yubiKey: fakeYubiKeys(cards), io });
  return await runPrompt(typed, (prompts) => store.open(serial, contextOf(prompts), work));
}

/**
 * The value a settled run fulfilled with.
 *
 * @param {PromiseSettledResult<T>} settled - The run's outcome.
 *
 * @returns {T} The value.
 * @throws {Error} The run's failure, if it failed.
 */
function settledValue<T>(settled: PromiseSettledResult<T>): T {
  if (settled.status === 'rejected') {
    throw asError(settled.reason);
  }
  return settled.value;
}

describe('the config key store, opening a card', () => {
  it('reads DO 0103 of the card with that serial after one PIN entry in mode 82', async () => {
    const record = fakeConfigKeyRecord();
    const card = fakeCard({ configKeyDo: record });
    const { settled } = await openWith([fakeCard(), card], card.serial, [`${fakePin()}\r`], (slot) => slot.read());
    expect(settledValue(settled)).toStrictEqual(record);
    expect(card.headers.filter((header) => header === VERIFY_82)).toHaveLength(1);
  });

  it('sends the PIN hashed, never as typed', async () => {
    const card = fakeCard();
    const pin = fakePin();
    const { settled } = await openWith([card], card.serial, [`${pin}\r`], (slot) => slot.read());
    settledValue(settled);
    expect(card.verifiedPins).toStrictEqual([derivePinVerifier(Buffer.from(pin), card.kdf)]);
  });

  it('may send only the configuration key commands', async () => {
    const card = fakeCard();
    const { yubiKey, allowlists } = recordingSessions(fakeYubiKeys([card]));
    const io = { terminal: new FakeTerminal(false), stderr: new FakeTerminal().screen, signals: new FakeSignals() };
    const store = createConfigKeyStore({ yubiKey, io });
    await runPrompt([`${fakePin()}\r`], (prompts) =>
      store.open(card.serial, contextOf(prompts), (slot) => slot.read()),
    );
    expect(allowlists).toStrictEqual([CONFIG_KEY_COMMANDS]);
  });

  it('writes DO 0103 through the slot', async () => {
    const card = fakeCard();
    const record = fakeConfigKeyRecord();
    const { settled } = await openWith([card], card.serial, [`${fakePin()}\r`], (slot) => slot.write(record));
    settledValue(settled);
    expect(card.configKeyDo()).toStrictEqual(record);
  });

  it('selects the OpenPGP application before anything else in the session', async () => {
    const card = fakeCard();
    const { settled } = await openWith([card], card.serial, [`${fakePin()}\r`], (slot) => slot.read());
    settledValue(settled);
    expect(card.headers.filter((header) => header === SELECT)).toHaveLength(2);
  });

  it('leaves no copy of the PIN in the buffers it allocated', async () => {
    const card = fakeCard();
    const pin = fakePin();
    const { buffers } = await withAllocations(() => openWith([card], card.serial, [`${pin}\r`], (slot) => slot.read()));
    expect(buffers.some((buffer) => buffer.includes(Buffer.from(pin, 'utf8')))).toBe(false);
  });
});

describe('the config key store, without the card it needs', () => {
  it('names the serial when no connected card has it', async () => {
    const serial = fakeSerial();
    const { settled } = await openWith([fakeCard()], serial, [], (slot) => slot.read());
    expect(() => settledValue(settled)).toThrow(YUBIKEY_MESSAGES.configCardMissing(serial));
  });

  it('names the serial when no YubiKey is connected at all', async () => {
    const serial = fakeSerial();
    const { settled } = await openWith([], serial, [], (slot) => slot.read());
    expect(() => settledValue(settled)).toThrow(YUBIKEY_MESSAGES.configCardMissing(serial));
  });

  it('names the serial and why a connected reader could not be read', async () => {
    const serial = fakeSerial();
    const reason = faker.lorem.sentence();
    const io = { terminal: new FakeTerminal(false), stderr: new FakeTerminal().screen, signals: new FakeSignals() };
    const store = createConfigKeyStore({ yubiKey: fakeYubiKeys([], [reason]), io });
    const { settled } = await runPrompt([], (prompts) => store.open(serial, contextOf(prompts), (slot) => slot.read()));
    expect(() => settledValue(settled)).toThrow(YUBIKEY_MESSAGES.configCardMissing(serial));
    expect(() => settledValue(settled)).toThrow(reason);
  });
});

describe('the config key store, before it asks for the PIN', () => {
  const [privateKey, serial] = [fakeScalar(), fakeSerial()];

  it('refuses a card whose PIN hashing is off, without asking for the PIN', async () => {
    const card = fakeCard({ kdfDo: hexBytes('81 01 00') });
    const { settled, screen } = await openWith([card], card.serial, [`${fakePin()}\r`], (slot) => slot.read());
    expect(() => settledValue(settled)).toThrow(CARD_MESSAGES.kdfOff);
    expect(screen).toBe('');
    expect(card.verifiedPins).toStrictEqual([]);
  });

  it.each([
    ['another serial and the same key', { privateKey }],
    ['the same serial and another key', { serial }],
  ])('refuses a card swapped in after discovery with %s', async (_name, same) => {
    const card = fakeCard({ privateKey, serial });
    const other = fakeCard(same);
    const io = { terminal: new FakeTerminal(false), stderr: new FakeTerminal().screen, signals: new FakeSignals() };
    const store = createConfigKeyStore({ yubiKey: fakeYubiKeys([card], [], [other]), io });
    const { settled } = await runPrompt([`${fakePin()}\r`], (prompts) =>
      store.open(card.serial, contextOf(prompts), (slot) => slot.read()),
    );
    expect(() => settledValue(settled)).toThrow('is not the one selected');
    expect(other.verifiedPins).toStrictEqual([]);
  });

  it('refuses two devices that report the serial it needs', async () => {
    const card = fakeCard();
    const copy = fakeCard({ serial: card.serial });
    const { settled } = await openWith([card, copy], card.serial, [`${fakePin()}\r`], (slot) => slot.read());
    expect(() => settledValue(settled)).toThrow(YUBIKEY_MESSAGES.duplicateIdentity);
    expect([...card.verifiedPins, ...copy.verifiedPins]).toStrictEqual([]);
  });
});

describe('the config key store, once the card is found', () => {
  it('asks again after a wrong PIN, as signing does', async () => {
    const record = fakeConfigKeyRecord();
    const card = fakeCard({ configKeyDo: record, wrongPins: 1 });
    const typed = [`${fakePin()}\r`, `${fakePin()}\r`];
    const { settled, screen } = await openWith([card], card.serial, typed, (slot) => slot.read());
    expect(settledValue(settled)).toStrictEqual(record);
    expect(screen).toContain(YUBIKEY_MESSAGES.wrongPin);
    expect(card.headers.filter((header) => header === VERIFY_82)).toHaveLength(2);
  });

  it('lets the person pick the card when no serial is given', async () => {
    const card = fakeCard();
    const { settled } = await openWith([card], undefined, ['y\r', `${fakePin()}\r`], (slot) =>
      Promise.resolve(slot.serial),
    );
    expect(settledValue(settled)).toBe(card.serial);
  });
});

describe('the config key store, inside the session', () => {
  it.each([
    ['y', true],
    ['', false],
    ['n', false],
  ])('confirmReplace answers %p as %s', async (answer, expected) => {
    const card = fakeCard();
    const { settled } = await openWith([card], card.serial, [`${fakePin()}\r`, `${answer}\r`], (slot) =>
      slot.confirmReplace(),
    );
    expect(settledValue(settled)).toBe(expected);
  });

  it('refuses without a terminal to ask for the PIN on', async () => {
    const card = fakeCard();
    const io = { terminal: new FakeTerminal(false), stderr: new FakeTerminal().screen, signals: new FakeSignals() };
    const store = createConfigKeyStore({ yubiKey: fakeYubiKeys([card]), io });
    await expect(store.open(card.serial, undefined, (slot) => slot.read())).rejects.toThrow(
      YUBIKEY_MESSAGES.configNeedsTerminal,
    );
  });

  it('opens its own raw terminal when the command has none open', async () => {
    const record = fakeConfigKeyRecord();
    const card = fakeCard({ configKeyDo: record });
    const terminal = new FakeTerminal().willType(`${fakePin()}\r`);
    const store = createConfigKeyStore({
      yubiKey: fakeYubiKeys([card]),
      io: { terminal, stderr: terminal.screen, signals: new FakeSignals() },
    });
    expect(await store.open(card.serial, undefined, (slot) => slot.read())).toStrictEqual(record);
    expect(terminal.rawModes).toStrictEqual([true, false]);
  });
});
