import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `ykwallet address`: the reference every other locale follows. */
const EN = {
  /** Usage line. */
  usage: 'Usage: ykwallet address',
  /** Help of `ykwallet address --help`: the usage line, what the command does and its options. */
  help:
    'Usage: ykwallet address\n' +
    '\n' +
    'Prints the signer address of a YubiKey once the card has proven it holds the key: after the user PIN, it signs\n' +
    'a random challenge (touch the key when asked), and the signature must recover to the address. Nothing else is\n' +
    'signed. A card that breaks the card policy, as ykwallet safe sign applies it, is refused (no old-firmware override).\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** Arguments were given; the usage line follows. */
  noArguments: (usage: string): string => `ykwallet address takes no arguments. ${usage}`,
  /** Shown before the PIN prompt: why the PIN is needed. */
  proofNotice: 'To prove this YubiKey holds the key, it signs a random challenge (nothing else is signed)',
  /** Shown once the challenge signature recovers to the address. */
  proven: 'The YubiKey proved it holds the key of this address',
  /** One line on `ykwallet address`, for the overview. */
  summary: 'Print the signer address of a YubiKey, proven with the user PIN',
};

/** The text of `ykwallet address`, in the locale of the environment. */
export const ADDRESS_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
