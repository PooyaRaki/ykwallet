import type { Hex } from 'viem';
import type { RouteGuard } from '#src/core/router/router.types.ts';
import type { OldFirmwareRule } from '#src/core/card/card.types.ts';
import type { ConfigKeySlot } from '#src/core/config/config.types.ts';
import type { CommandIo, TerminalIo } from '#src/core/terminal/terminal.types.ts';
import type {
  PinUse,
  OpenCard,
  YubiKeyModule,
  BitcoinYubiKey,
  IdentifiedCard,
  AvailableYubiKey,
  ChoosableYubiKey,
  DiscoveredYubiKey,
} from '#src/core/yubikey/yubikey.types.ts';

/** What the guard module is built from: the process streams and signals, and the YubiKey module. */
export interface GuardModuleDependencies extends CommandIo {
  /** Finds, chooses, opens and unlocks YubiKeys. */
  readonly yubiKey: YubiKeyModule;
}

/** What a command gets with any YubiKey unlocked. */
export interface CardAccess {
  /** The raw terminal and stderr, to ask and to show progress. */
  readonly io: TerminalIo;
  /** The configuration key of the unlocked card. */
  readonly configSlot: ConfigKeySlot;
}

/** What a command gets to prove a YubiKey holds its Ethereum key: one signature, and nothing else on the card. */
export interface ProofAccess {
  /** The raw terminal and stderr, to ask and to show progress. */
  readonly io: TerminalIo;
  /** The chosen key. */
  readonly key: AvailableYubiKey;
  /** Signs one hash, once the user touches the key. The PIN covers a single signature. */
  readonly sign: (hash: Hex) => Promise<Hex>;
}

/** What a command gets to sign with an Ethereum key something the user reviews first. */
export interface SignerAccess extends CardAccess {
  /** The chosen key. */
  readonly key: AvailableYubiKey;
  /**
   * Locks the card, runs `review`, which throws to stop there, then asks for the PIN again and signs once the user
   * touches the key.
   */
  readonly reviewAndSign: (hash: Hex, review: () => Promise<void>) => Promise<Hex>;
}

/** What a command gets with a Bitcoin key. */
export interface BitcoinAccess extends CardAccess {
  /** The chosen key. */
  readonly key: BitcoinYubiKey;
  /** Signs each 32-byte digest, one touch each: only for what moves no funds, such as a random challenge. */
  readonly sign: (digests: readonly Buffer[]) => Promise<Buffer[]>;
  /** As {@link SignerAccess.reviewAndSign}, for several digests, with one touch each. */
  readonly reviewAndSign: (digests: readonly Buffer[], review: () => Promise<void>) => Promise<Buffer[]>;
}

/** Which Ethereum keys a command takes, as its arguments say. */
export interface SignerChoice {
  /** The only address to accept, or `undefined` to let the user choose. */
  readonly signer: Hex | undefined;
  /** What to do with firmware the card policy refuses. */
  readonly oldFirmware: OldFirmwareRule;
}

/** The PIN guards: a route takes the one that gives what its command needs. */
export interface GuardModule {
  /** Any YubiKey, for a command that only reads or changes the configuration. */
  readonly card: RouteGuard<CardAccess>;
  /** A YubiKey with an Ethereum key, for the proof of its address. */
  readonly proof: RouteGuard<ProofAccess>;
  /** A YubiKey with an Ethereum key, picked as the command's arguments say, to sign after a review. */
  readonly signer: (choose: (args: readonly string[]) => SignerChoice) => RouteGuard<SignerAccess>;
  /** A YubiKey with a Bitcoin key. */
  readonly bitcoin: RouteGuard<BitcoinAccess>;
}

/** An unlocked YubiKey: the terminal, the key chosen and the session to it. */
export interface UnlockedCard<K, I extends IdentifiedCard> {
  readonly io: TerminalIo;
  readonly key: K;
  readonly card: OpenCard<I>;
}

/** The terminal and the session of an unlocked YubiKey, whatever its key. */
export type UnlockedSession = Pick<UnlockedCard<unknown, IdentifiedCard>, 'io' | 'card'>;

/** How one kind of guard finds, opens and unlocks a YubiKey, and what it gives the command. */
export interface GuardKind<K extends ChoosableYubiKey, I extends IdentifiedCard, Access> {
  /** Lists the YubiKeys the command may use. */
  readonly discover: (args: readonly string[]) => Promise<DiscoveredYubiKey<K>[]>;
  /** The only address to accept, if the arguments name one. */
  readonly signerOf?: (args: readonly string[]) => Hex | undefined;
  /** Opens a session to the chosen one. */
  readonly open: (key: K) => Promise<OpenCard<I>>;
  /** What the first PIN unlocks. */
  readonly use: PinUse;
  /** Builds what the command gets. */
  readonly accessOf: (unlocked: UnlockedCard<K, I>) => Access;
}
