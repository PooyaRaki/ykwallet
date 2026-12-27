/** The English text of `ykwallet address`: the reference every other locale follows. */
export const EN = {
  /** Usage line. */
  usage: 'Usage: ykwallet address',
  /** Help of `ykwallet address --help`: the usage line, what the command does and its options. */
  help:
    'Usage: ykwallet address\n' +
    '\n' +
    'Prints the Ethereum address of a YubiKey (the signer address), then its Bitcoin address (native SegWit, on the\n' +
    'network set in bitcoin.network), one per line, each once the card has proven it holds that key: after the user\n' +
    'PIN, the key signs a random challenge (touch the YubiKey when asked, once per key). Nothing else is signed and no\n' +
    'server is contacted, so it works offline. Without a configuration it can use, the network is mainnet.\n' +
    '\n' +
    'A YubiKey with only one usable key prints only the address of that key, and a warning says why. A card that\n' +
    'breaks the card policy, as ykwallet safe sign applies it, is refused (no old-firmware override).\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** Arguments were given; the usage line follows. */
  noArguments: (usage: string): string => `ykwallet address takes no arguments. ${usage}`,
  /**
   * Names the network of the Bitcoin address, before the touch that proves it; the network follows. The `btc` commands have the
   * same line in their own text, which this module may not import.
   */
  networkNotice: (network: string): string => `Bitcoin network: ${network}`,
  /** Shown before the Ethereum touch: why the Ethereum key signs. */
  ethereumProofNotice:
    'To prove this YubiKey holds the Ethereum key, it signs a random challenge (nothing else is signed)',
  /** Shown once the challenge signature recovers to the Ethereum address. */
  ethereumProven: 'The YubiKey proved it holds the key of its Ethereum address',
  /** Shown before the Bitcoin touch: why the Bitcoin key signs. */
  bitcoinProofNotice:
    'To prove this YubiKey holds the Bitcoin key, it signs a random challenge (nothing else is signed)',
  /** Shown once the challenge signature verifies against the Bitcoin key. */
  bitcoinProven: 'The YubiKey proved it holds the key of its Bitcoin address',
  /** Only the Bitcoin address is printed; why the Ethereum key cannot be used follows. */
  noEthereumAddress: (reason: string): string => `No Ethereum address: ${reason}`,
  /** The configuration cannot be used, so the default network holds; why follows. */
  defaultNetwork: (network: string, reason: string): string =>
    `The configuration cannot be used, so the Bitcoin address is for ${network}, the default: ${reason}`,
  /** Only the Ethereum address is printed; why the Bitcoin key cannot be used follows. */
  noBitcoinAddress: (reason: string): string => `No Bitcoin address: ${reason}`,
  /** One line on `ykwallet address`, for the overview. */
  summary: 'Print the Ethereum and Bitcoin addresses of a YubiKey, proven with the user PIN',
};
