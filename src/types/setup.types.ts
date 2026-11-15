import type { Address } from 'viem';
import type { SealedSecret } from '#src/secrets/sealed-secret.ts';

/** The signing key derived from a mnemonic. */
export interface DerivedKey {
  /** The 32-byte private key, sealed. The owner must destroy it. */
  key: SealedSecret;
  /** The 65-byte uncompressed public key (0x04 prefix). */
  publicKey: Buffer;
  /** The EIP-55 checksummed Ethereum address of the public key. */
  address: Address;
}

/** What the user chose to switch on in this run (settings already on are never asked, so they are `false`). */
export interface SettingsPlan {
  /** Turn on the PIN key derivation (iterated-salted S2K, SHA-256). */
  readonly enableKdf: boolean;
  /** Set the signature touch policy to `fixed`. */
  readonly setTouchFixed: boolean;
  /** Make the user PIN valid for one signature only. */
  readonly setPinOnce: boolean;
}

/** The PINs typed for this run. The owner must zero every buffer. */
export interface PinPlan {
  /** The admin PIN (PW3) now on the card, used to authorise the writes. */
  readonly adminPin: Buffer;
  /** The admin PIN to set, or `undefined` to keep the current one. */
  readonly newAdminPin: Buffer | undefined;
  /** The user PIN to set, or `undefined` to keep the current one. */
  readonly newUserPin: Buffer | undefined;
}

/** The wording of the PIN tries check for one PIN. */
export interface PinTriesCopy {
  /** Label of the line that prints the tries left (a colon and the number follow). */
  readonly triesLabel: string;
  /** Refusal when no tries are left. */
  readonly blockedMessage: string;
  /** Prompt that asks for `yes` when one try is left. */
  readonly lastTryPrompt: string;
}

/** What a new PIN of one kind must satisfy, and how it is prompted. */
export interface NewPinRules {
  /** Name used in prompts and errors, e.g. `admin PIN`. */
  readonly name: string;
  /** Shortest accepted length in bytes. */
  readonly minLength: number;
  /** Longest accepted length in bytes. */
  readonly maxLength: number;
  /** The factory PIN, which is refused. */
  readonly defaultPin: string;
}

/** The prompts and limits of a secret that is typed twice. */
export interface ConfirmedEntryRequest {
  /** First prompt. */
  readonly prompt: string;
  /** Prompt for the second entry. */
  readonly repeatPrompt: string;
  /** Name used in input errors. */
  readonly label: string;
  /** Longest input in bytes. */
  readonly maxBytes: number;
}
