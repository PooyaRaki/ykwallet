import { isAnsweredYes } from '#src/core/terminal/yes-no-prompt.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import type { ConfigKeySlot } from '#src/core/config/config.types.ts';
import { CONFIG_KEY_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type { OpenCard, IdentifiedCard } from '#src/core/yubikey/yubikey.types.ts';
import { readConfigKeyRecord, writeConfigKeyRecord } from '#src/core/openpgp/config-key-data.ts';

/**
 * The card side of the encrypted configuration: private-use DO 0103 of a card unlocked for mode 82.
 *
 * @param {OpenCard<IdentifiedCard>} card - The session. The slot may send only `CONFIG_KEY_COMMANDS` through it.
 * @param {PromptIo} io - The terminal for the questions.
 *
 * @returns {ConfigKeySlot} Reads and writes the data object; the card refuses both while it is locked.
 */
export function configSlotOf(card: OpenCard<IdentifiedCard>, io: PromptIo): ConfigKeySlot {
  const transmit = card.transmitWith(CONFIG_KEY_COMMANDS);
  return {
    serial: card.identity.info.serial,
    read: (): Promise<Buffer> => readConfigKeyRecord(transmit),
    write: (record: Buffer): Promise<void> => writeConfigKeyRecord(transmit, record),
    confirmReplace: (): Promise<boolean> => isAnsweredYes(YUBIKEY_MESSAGES.configKeyReplace, false, io),
    confirmStartOver: (): Promise<boolean> => isAnsweredYes(YUBIKEY_MESSAGES.configStartOver, false, io),
  };
}
