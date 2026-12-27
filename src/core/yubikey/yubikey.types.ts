import type { Hex } from 'viem';
import type { ConfigKeySlot } from '#src/core/config/config.types.ts';
import type { PcscReader, PcscFactory } from '#src/core/pcsc/pcsc.types.ts';
import type { Transmit, AllowedCommand } from '#src/core/apdu/apdu.types.ts';
import type { PromptIo, SessionGuard } from '#src/core/terminal/terminal.types.ts';
import type {
  CardInfo,
  KeyIdentity,
  SlotIdentity,
  AnyKeyIdentity,
  AddressIdentity,
  FirmwareVersion,
  OldFirmwareRule,
  BitcoinKeyIdentity,
} from '#src/core/card/card.types.ts';

/** An open, exclusive connection to the smart card inside a YubiKey. */
export interface YubiKeyConnection {
  /** Gives a way to send raw APDUs to the card, limited to the commands named. */
  readonly transmitWith: (allowlist: readonly AllowedCommand[]) => Transmit;
  /**
   * Disconnects with a card reset (dropping any PIN verification) and releases the PC/SC context.
   * Idempotent: later calls return the same promise.
   *
   * @returns A promise that settles once both are done; it rejects if the disconnect failed.
   */
  readonly close: () => Promise<void>;
}

/** A connection whose card was checked, and who that card is. */
export interface CheckedConnection<I extends IdentifiedCard> {
  readonly connection: YubiKeyConnection;
  readonly identity: I;
}

/** Who a card in an open session is, as far as every kind of key shares it. */
export interface IdentifiedCard {
  /** Read-only card facts: its serial, PIN tries and KDF among them. */
  readonly info: CardInfo;
}

/**
 * Reads who the card in an open connection is, and throws when it is not the one chosen.
 *
 * @param transmit - Sends one raw APDU to the card.
 * @returns What the card reports.
 */
export type SameCardCheck<I extends IdentifiedCard> = (transmit: Transmit) => Promise<I>;

/** The part of a session that signing with the Ethereum key needs. */
export type EthereumSigningCard = Pick<OpenCard<KeyIdentity>, 'identity' | 'transmitWith'>;

/** The part of a session that signing with the Bitcoin key needs. */
export type BitcoinSigningCard = Pick<OpenCard<BitcoinKeyIdentity>, 'identity' | 'transmitWith'>;

/** One exclusive session to the chosen card, held for a whole command. */
export interface OpenCard<I extends IdentifiedCard> {
  /** What the card reported when it was last checked. */
  readonly identity: I;
  /** Gives a way to send raw APDUs, limited to the commands named. It keeps working after a reset. */
  readonly transmitWith: (allowlist: readonly AllowedCommand[]) => Transmit;
  /** Resets the card, which forgets every verified PIN, and checks it is still the same card. */
  readonly reset: () => Promise<void>;
  /** Checks it is still the same card, on the same connection: a card taken out since then is refused. */
  readonly recheck: () => Promise<void>;
  /** Resets the card and releases PC/SC, a reset under way included. Later calls change nothing. */
  readonly close: () => Promise<void>;
}

/**
 * What a user PIN entry unlocks: the Bitcoin key and the configuration key until the card is reset (`other`, mode 82),
 * or with the one PIN typed also one signature with the signature key (`both`, modes 81 and 82).
 */
export type PinUse = 'other' | 'both';

/** What the check of a PIN's remaining tries shows. */
export interface PinTriesText {
  /** Label of the tries line (a colon and the number follow). */
  readonly label: string;
  /** Asked before the last try. */
  readonly lastTryPrompt: string;
  /** The error when no try is left. */
  readonly blockedMessage: string;
}

/** How long to wait for readers. */
export interface ReaderTiming {
  /** How long to wait for the first matching reader with a card. */
  readonly timeoutMs: number;
}

/** Outcome of probing one reader during discovery. */
export type ReaderProbeResult<T> =
  | {
      readonly readerName: string;
      readonly available: true;
      readonly value: T;
    }
  | {
      readonly readerName: string;
      readonly available: false;
      /** One-line reason the reader could not be used (busy, card error, …). */
      readonly reason: string;
    };

/** A YubiKey that was read during discovery and can be chosen from the key list. */
export interface ChoosableYubiKey {
  readonly available: true;
  readonly readerName: string;
  /** Card serial, 8 upper-case hex digits. */
  readonly serial: string;
  readonly firmwareVersion: FirmwareVersion;
  /** What tells its key from others: the Ethereum address, or the Bitcoin public key in hex; `undefined` if empty. */
  readonly keyId: string | undefined;
}

/** A YubiKey that was read during discovery; `address` is `undefined` when its signature slot is empty. */
export interface SelectableYubiKey extends ChoosableYubiKey {
  /** Address of the signature key, or `undefined` if the signature slot is empty. */
  readonly address: Hex | undefined;
}

/** A discovered YubiKey whose authentication slot holds a Bitcoin key. */
export interface BitcoinYubiKey extends ChoosableYubiKey {
  /** The authentication key's public key, 33 bytes compressed. */
  readonly publicKey: Buffer;
}

/** A discovered YubiKey with an Ethereum key, a Bitcoin key or both, to prove their addresses. */
export interface AddressYubiKey extends ChoosableYubiKey {
  /** Address of the signature key, or `undefined` without a usable one. */
  readonly address: Hex | undefined;
  /** The authentication key's public key, 33 bytes compressed, or `undefined` without a usable one. */
  readonly publicKey: Buffer | undefined;
}

/** A discovered YubiKey that can be used for signing: its signature slot holds a key. */
export type AvailableYubiKey = SelectableYubiKey & { readonly address: Hex };

/** A YubiKey found during discovery: a card that was read, or a reader that could not be used. */
export type DiscoveredYubiKey<K extends ChoosableYubiKey = AvailableYubiKey> =
  | K
  | {
      readonly available: false;
      readonly readerName: string;
      /** One-line reason the reader could not be used. */
      readonly reason: string;
      /** `true` when the card was read but the caller's {@link CardCheck} refused it (the card policy). */
      readonly refused?: true;
    };

/**
 * Decides during discovery whether a card that was read may be offered at all.
 *
 * @param info - What the card reported.
 * @returns The one-line reason the card is refused, or `undefined` to offer it.
 */
export type CardCheck = (info: CardInfo) => string | undefined;

/** What to wait for. */
export interface ReaderWait {
  /** Which readers count. */
  readonly accept: (reader: PcscReader) => boolean;
  /** How long to wait. */
  readonly timing: ReaderTiming;
  /** Error message on timeout. */
  readonly notFoundMessage: string;
}

/** What the YubiKey module is built from: the way to reach PC/SC, and how long to wait for readers. */
export interface YubiKeyModuleDependencies {
  /** Creates the PC/SC context (the FFI worker in production, a fake in tests). */
  readonly createPcscContext: PcscFactory;
  /** Reader wait timings. */
  readonly timing: ReaderTiming;
}

/** How a command may use a card session: what it may send, and what guards the session. */
export interface SessionAccess {
  /** The only commands the session may send. */
  readonly allowlist: readonly AllowedCommand[];
  /** Installed for the lifetime of the session (signal handlers). */
  readonly guard: SessionGuard;
}

/** Work to run with the card in an open session. */
export type SessionWork<T> = (transmit: Transmit) => Promise<T>;

/** How one of the discovered keys is chosen. */
export interface KeyChoice {
  /** The only address to accept; without it the user picks. */
  readonly signer?: string | undefined;
  /**
   * Whether two cards may hold the same key, as two restored from one seed phrase do: only for a command that uses no
   * such key, so that nothing but the serial matters.
   */
  readonly canKeyRepeat?: boolean | undefined;
  /** The error when every card that was read is refused; without it, that none meets the card policy. */
  readonly refusedMessage?: string | undefined;
}

/** The YubiKey module: finds, chooses and opens YubiKeys, bound once to its PC/SC dependencies. */
export interface YubiKeyModule {
  /** Discovers the connected YubiKeys and applies the card policy to each (see `policyRefusal`). */
  readonly discoverCompliant: (oldFirmware: OldFirmwareRule) => Promise<DiscoveredYubiKey[]>;
  /** Discovers the connected YubiKeys for setup, empty slots included. */
  readonly discoverSetupCandidates: () => Promise<DiscoveredYubiKey<SelectableYubiKey>[]>;
  /** Discovers the connected YubiKeys whatever key they hold, refuses those whose user PIN cannot be unblocked. */
  readonly discoverBlockedPins: () => Promise<DiscoveredYubiKey<ChoosableYubiKey>[]>;
  /** Discovers the connected YubiKeys with a Bitcoin key, applies the Bitcoin card policy. */
  readonly discoverBitcoin: (oldFirmware: OldFirmwareRule) => Promise<DiscoveredYubiKey<BitcoinYubiKey>[]>;
  /** Discovers the connected YubiKeys with an Ethereum key, a Bitcoin key or both, applies the card policy. */
  readonly discoverAddressKeys: (oldFirmware: OldFirmwareRule) => Promise<DiscoveredYubiKey<AddressYubiKey>[]>;
  /** Chooses one key: the `signer` match, or the user's pick. */
  readonly select: <K extends ChoosableYubiKey>(
    keys: readonly DiscoveredYubiKey<K>[],
    choice: KeyChoice,
    io: PromptIo,
  ) => Promise<K>;
  /** Runs `work` in one exclusive session to the key, closed with a card reset. */
  readonly withSession: <T>(key: ChoosableYubiKey, access: SessionAccess, work: SessionWork<T>) => Promise<T>;
  /** Opens a session to the chosen card, whatever its slots hold, once it is checked to be that card still. */
  readonly openCard: (key: SelectableYubiKey) => Promise<OpenCard<SlotIdentity>>;
  /** Opens a session to the chosen card, whatever kind of key it holds, once it is checked to be that card still. */
  readonly openAnyCard: (key: ChoosableYubiKey) => Promise<OpenCard<AnyKeyIdentity>>;
  /** Opens a session to the chosen Ethereum key, once the card is checked to hold it still. */
  readonly openKey: (key: AvailableYubiKey) => Promise<OpenCard<KeyIdentity>>;
  /** Opens a session to the chosen card, once it is checked to hold the same Ethereum and Bitcoin keys still. */
  readonly openAddressKeys: (key: AddressYubiKey) => Promise<OpenCard<AddressIdentity>>;
  /** Opens a session to the chosen Bitcoin key, once the card is checked to hold it still. */
  readonly openBitcoinKey: (key: BitcoinYubiKey) => Promise<OpenCard<BitcoinKeyIdentity>>;
  /** Asks for the user PIN and has the card check it, for the uses named. */
  readonly unlock: (card: OpenCard<IdentifiedCard>, use: PinUse, io: PromptIo) => Promise<void>;
  /** Asks for the admin PIN and has the card check it, to set a new user PIN: only on a card whose user PIN is blocked. */
  readonly unlockBlockedPin: (card: OpenCard<IdentifiedCard>, io: PromptIo) => Promise<void>;
  /** Asks for a new user PIN, twice, and sets it on a card whose admin PIN was accepted. */
  readonly replaceUserPin: (card: OpenCard<IdentifiedCard>, io: PromptIo) => Promise<void>;
  /** Signs a hash on an unlocked card, once the user touches the key. */
  readonly signHash: (card: EthereumSigningCard, hash: Hex, io: PromptIo) => Promise<Hex>;
  /** Signs each digest with the Bitcoin key of an unlocked card, one touch each. */
  readonly signDigests: (card: BitcoinSigningCard, digests: readonly Buffer[], io: PromptIo) => Promise<Buffer[]>;
  /** The configuration key of an unlocked card: DO 0103. */
  readonly configSlot: (card: OpenCard<IdentifiedCard>, io: PromptIo) => ConfigKeySlot;
}
