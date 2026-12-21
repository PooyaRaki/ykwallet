import { readCardInfo } from '#src/core/card/card-info.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { readTextLine } from '#src/core/terminal/tty-input.ts';
import { createPinEntry } from '#src/core/yubikey/pin-signing.ts';
import { isAnsweredYes } from '#src/core/terminal/yes-no-prompt.ts';
import { verifyTypedPin } from '#src/core/card/pin-verification.ts';
import { verifyUserPin } from '#src/core/openpgp/openpgp-commands.ts';
import { CONFIG_KEY_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { withRawTerminal } from '#src/core/terminal/command-runner.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { OFFER_ANSWER_MAX_LENGTH } from '#src/core/yubikey/yubikey.constants.ts';
import type { PromptIo, CommandIo, PromptContext } from '#src/core/terminal/terminal.types.ts';
import { readConfigKeyRecord, writeConfigKeyRecord } from '#src/core/openpgp/config-key-data.ts';
import type { ConfigKeySlot, ConfigKeyStore, EncryptionAnswer } from '#src/core/config/config.types.ts';
import type {
  SelectableYubiKey,
  DiscoveredYubiKey,
  ConfigKeyStoreDependencies,
} from '#src/core/yubikey/yubikey.types.ts';

/**
 * Whether a prompt can be shown: the command's own phase, or a terminal this run can put in raw mode.
 *
 * @param {Pick<CommandIo, 'terminal'>} io - The command's terminal input.
 * @param {PromptContext | undefined} context - The command's open phase, if any.
 *
 * @returns {boolean} `true` when the person can be asked.
 */
function canPrompt(io: Pick<CommandIo, 'terminal'>, context: PromptContext | undefined): boolean {
  return context !== undefined || (io.terminal.isTTY === true && io.terminal.setRawMode !== undefined);
}

/**
 * Runs `body` with a prompt context: the command's own, or one from a raw-terminal phase opened just for it (two raw
 * phases must never be open at once).
 *
 * @param {ConfigKeyStoreDependencies['io']} io - The command's terminal, stderr and signals.
 * @param {PromptContext | undefined} context - The command's open phase, if any.
 * @param {(context: PromptContext) => Promise<T>} body - What needs the prompts.
 *
 * @returns {Promise<T>} Whatever `body` returns.
 * @throws {Error} `YUBIKEY_MESSAGES.configNeedsTerminal` without a terminal, or whatever `body` throws.
 */
async function withPromptContext<T>(
  io: ConfigKeyStoreDependencies['io'],
  context: PromptContext | undefined,
  body: (context: PromptContext) => Promise<T>,
): Promise<T> {
  if (context !== undefined) {
    return await body(context);
  }
  if (!canPrompt(io, context)) {
    throw new Error(YUBIKEY_MESSAGES.configNeedsTerminal);
  }
  return await withRawTerminal(io, (phase) =>
    body({ io: { terminal: phase.terminal, stderr: io.stderr }, guard: phase.signalHandlers.guardSession }),
  );
}

/**
 * Discovers the connected YubiKeys, with none found as an empty list rather than an error, so the caller can name the
 * card it needs.
 *
 * @param {ConfigKeyStoreDependencies['yubiKey']} yubiKey - Discovery.
 *
 * @returns {Promise<DiscoveredYubiKey<SelectableYubiKey>[]>} The cards and the readers that could not be read.
 * @throws {Error} Any discovery failure other than finding nothing.
 */
async function discoverOrNone(
  yubiKey: ConfigKeyStoreDependencies['yubiKey'],
): Promise<DiscoveredYubiKey<SelectableYubiKey>[]> {
  try {
    return await yubiKey.discoverSetupCandidates();
  } catch (error) {
    if (error instanceof Error && error.message === YUBIKEY_MESSAGES.notFound) {
      return [];
    }
    throw error;
  }
}

/**
 * Names the readers that could not be read, such as a card held by another program, for the missing-card error.
 *
 * @param {readonly DiscoveredYubiKey<SelectableYubiKey>[]} keys - What discovery found.
 *
 * @returns {string} The sentence to append, or an empty string when every reader was read.
 */
function unreadableReaders(keys: readonly DiscoveredYubiKey<SelectableYubiKey>[]): string {
  const reasons = keys.flatMap((key) => (key.available ? [] : [`${key.readerName}: ${key.reason}`]));
  return reasons.length === 0 ? '' : YUBIKEY_MESSAGES.configCardUnreadable(reasons.join('; '));
}

/**
 * Finds the card that holds the configuration key, or lets the person pick one for a new key.
 *
 * @param {ConfigKeyStoreDependencies['yubiKey']} yubiKey - Discovery and selection.
 * @param {string | undefined} serial - The card asked for; `undefined` to pick.
 * @param {PromptIo} io - The terminal for the pick.
 *
 * @returns {Promise<SelectableYubiKey>} The card.
 * @throws {Error} `YUBIKEY_MESSAGES.configCardMissing` if no connected card has `serial` (none connected included),
 * with the reasons of the readers that could not be read.
 */
async function findCard(
  yubiKey: ConfigKeyStoreDependencies['yubiKey'],
  serial: string | undefined,
  io: PromptIo,
): Promise<SelectableYubiKey> {
  if (serial === undefined) {
    return await yubiKey.select(await yubiKey.discoverSetupCandidates(), undefined, io);
  }
  const keys = await discoverOrNone(yubiKey);
  const key = keys.find(
    (candidate): candidate is SelectableYubiKey => candidate.available && candidate.serial === serial,
  );
  if (key === undefined) {
    throw new Error(`${YUBIKEY_MESSAGES.configCardMissing(serial)}${unreadableReaders(keys)}`);
  }
  return key;
}

/**
 * Asks for the user PIN and has the card verify it in mode 82, zeroing the PIN right after. A wrong PIN is asked again
 * while tries are left.
 *
 * @param {Transmit} transmit - The open session.
 * @param {PromptIo} io - The terminal for the PIN.
 *
 * @throws {Error} If the PIN is blocked or the entry is aborted.
 */
async function unlock(transmit: Transmit, io: PromptIo): Promise<void> {
  const info = await readCardInfo(transmit);
  await verifyTypedPin(transmit, createPinEntry(info, io), (pin) => verifyUserPin(transmit, pin, info.kdf));
}

/**
 * The slot of one unlocked card.
 *
 * @param {Transmit} transmit - The open session, PIN verified.
 * @param {string} serial - The card's serial.
 * @param {PromptIo} io - The terminal for the replace question.
 *
 * @returns {ConfigKeySlot} Reads and writes DO 0103.
 */
function slotOf(transmit: Transmit, serial: string, io: PromptIo): ConfigKeySlot {
  return {
    serial,
    read: (): Promise<Buffer> => readConfigKeyRecord(transmit),
    write: (record: Buffer): Promise<void> => writeConfigKeyRecord(transmit, record),
    confirmReplace: (): Promise<boolean> => isAnsweredYes(YUBIKEY_MESSAGES.configKeyReplace, false, io),
  };
}

/**
 * Asks whether to encrypt a plain configuration. The save it follows already stands, so no answer is refused: anything
 * but yes (or y) and never, an empty answer included, means not now.
 *
 * @param {PromptIo} io - The terminal to ask on.
 *
 * @returns {Promise<EncryptionAnswer>} `yes`, `never` or `not-now`.
 */
async function askToEncrypt(io: PromptIo): Promise<EncryptionAnswer> {
  const answers = YUBIKEY_MESSAGES.offerEncryptionAnswers;
  const typed = await readTextLine(io.terminal, io.stderr, {
    prompt: YUBIKEY_MESSAGES.offerEncryptionPrompt,
    label: YUBIKEY_MESSAGES.offerEncryptionLabel,
    maxLength: OFFER_ANSWER_MAX_LENGTH,
  });
  const answer = typed.trim().toLowerCase();
  if (answer === answers.yes || answer === answers.yesShort) {
    return 'yes';
  }
  return answer === answers.never ? 'never' : 'not-now';
}

/**
 * Builds the card side of the encrypted configuration: private-use DO 0103, unlocked by the user PIN in mode 82, in a
 * session that may send only `CONFIG_KEY_COMMANDS`.
 *
 * @param {ConfigKeyStoreDependencies} deps - The YubiKey module and the command's terminal, stderr and signals.
 *
 * @returns {ConfigKeyStore<PromptContext>} The store the configuration module encrypts through.
 */
export function createConfigKeyStore(deps: ConfigKeyStoreDependencies): ConfigKeyStore<PromptContext> {
  const { yubiKey, io } = deps;
  return {
    open: <T>(
      serial: string | undefined,
      context: PromptContext | undefined,
      work: (slot: ConfigKeySlot) => Promise<T>,
    ): Promise<T> =>
      withPromptContext(io, context, async (prompts) => {
        const key = await findCard(yubiKey, serial, prompts.io);
        const access = { allowlist: CONFIG_KEY_COMMANDS, guard: prompts.guard };
        return await yubiKey.withSession(key, access, async (transmit) => {
          await unlock(transmit, prompts.io);
          return await work(slotOf(transmit, key.serial, prompts.io));
        });
      }),
    offerEncryption: (context: PromptContext | undefined): Promise<EncryptionAnswer | undefined> =>
      canPrompt(io, context)
        ? withPromptContext(io, context, (prompts) => askToEncrypt(prompts.io))
        : Promise.resolve(undefined),
  };
}
