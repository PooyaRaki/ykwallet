// The facade between the commands and everything below them. A command sees only the wallet it is given: not which device
// holds the key, how it was opened, or what the user had to do for it.
import type { Hex } from 'viem';
import type { TerminalIo } from '#src/core/terminal/terminal.types.ts';
import type { AppConfig, ConfigChange } from '#src/core/config/config.types.ts';

/** The settings that belong to a wallet. */
export interface WalletSettings {
  /** Reads and validates the settings; the defaults hold when none were saved. */
  readonly load: () => Promise<AppConfig>;
  /** Applies `change` to the settings, validates the result and saves it. */
  readonly update: (change: ConfigChange) => Promise<AppConfig>;
  /** Saves the API key of the Safe services. */
  readonly setApiKey: (apiKey: string) => Promise<void>;
}

/** What every command with a wallet gets: the terminal and the settings. */
export interface Wallet {
  /** The raw terminal and stderr, to ask and to show progress. */
  readonly io: TerminalIo;
  readonly settings: WalletSettings;
}

/** An Ethereum key that can be proven, and nothing else. */
export interface ProvableEthereumKey {
  readonly available: true;
  readonly address: Hex;
  /** Proves the wallet holds the key, by signing a random challenge. Throws when it does not. */
  readonly prove: (challenge: Hex) => Promise<void>;
}

/** A Bitcoin key that can be proven, and nothing else. */
export interface ProvableBitcoinKey {
  readonly available: true;
  /** The compressed public key, 33 bytes. */
  readonly publicKey: Buffer;
  /** Proves the wallet holds the key, by signing a random 32-byte challenge. Throws when it does not. */
  readonly prove: (challenge: Buffer) => Promise<void>;
}

/** Why a wallet has no key of one kind to prove. */
export interface MissingKey {
  readonly available: false;
  /** One line for the user. */
  readonly reason: string;
}

/** An Ethereum key and a Bitcoin key that can be proven, one of which may be missing, and settings that can be read. */
export interface AddressWallet extends Pick<Wallet, 'io'> {
  readonly settings: Pick<WalletSettings, 'load'>;
  readonly ethereum: ProvableEthereumKey | MissingKey;
  readonly bitcoin: ProvableBitcoinKey | MissingKey;
}

/** A wallet that signs with its Ethereum key. */
export interface SigningWallet extends Wallet {
  readonly address: Hex;
  /** Signs a hash once `review` has shown the user what it is for; a `review` that throws stops the signature. */
  readonly sign: (hash: Hex, review: () => Promise<void>) => Promise<Hex>;
}

/** A wallet that signs with its Bitcoin key. */
export interface BitcoinWallet extends Wallet {
  /** The compressed public key, 33 bytes. */
  readonly publicKey: Buffer;
  /** As {@link SigningWallet.sign}, for several 32-byte digests; the signatures come in the same order. */
  readonly sign: (digests: readonly Buffer[], review: () => Promise<void>) => Promise<Buffer[]>;
}

/** Which wallets a command that signs accepts, as its arguments say. */
export interface SignerChoice {
  /** The only address to accept, or `undefined` to let the user choose. */
  readonly signer: Hex | undefined;
  /** Whether the user accepts a key with old firmware. */
  readonly acceptOldFirmware: boolean;
}

/** A wallet whose user PIN is blocked, once its admin PIN was accepted: a new user PIN can be chosen, nothing else. */
export interface BlockedWallet {
  /** Has the user choose a new user PIN and sets it, which unblocks the wallet. Throws when it is not set. */
  readonly chooseNewPin: () => Promise<void>;
}
