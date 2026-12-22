import type { Hex } from 'viem';
import type { ConfigKeyStore } from '#src/core/config/config.types.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import type { PcscReader, PcscFactory } from '#src/core/pcsc/pcsc.types.ts';
import type { Transmit, AllowedCommand } from '#src/core/apdu/apdu.types.ts';
import type { PromptIo, CommandIo, SessionGuard, PromptContext } from '#src/core/terminal/terminal.types.ts';
import type {
  CardInfo,
  KeyIdentity,
  FirmwareVersion,
  OldFirmwareRule,
  BitcoinKeyIdentity,
} from '#src/core/card/card.types.ts';

/** An open, exclusive connection to the smart card inside a YubiKey. */
export interface YubiKeyConnection {
  /** Sends a raw APDU to the card. */
  readonly transmit: Transmit;
  /**
   * Disconnects with a card reset (dropping any PIN verification) and releases the PC/SC context.
   * Idempotent: later calls return the same promise.
   *
   * @returns A promise that settles once both are done; it rejects if the disconnect failed.
   */
  readonly close: () => Promise<void>;
}

/** How long to wait for readers. */
export interface ReaderTiming {
  /** How long to wait for the first matching reader with a card. */
  readonly timeoutMs: number;
  /** After the first card shows up, how long to keep collecting further readers. */
  readonly settleMs: number;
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

/** A YubiKey that was read during discovery and can be chosen from the key list, labelled by an address. */
export interface ChoosableYubiKey {
  readonly available: true;
  readonly readerName: string;
  /** Card serial, 8 upper-case hex digits. */
  readonly serial: string;
  readonly firmwareVersion: FirmwareVersion;
  /** The address the key list shows, or `undefined` if the slot is empty. */
  readonly address: string | undefined;
}

/** A YubiKey that was read during discovery; `address` is `undefined` when its signature slot is empty. */
export interface SelectableYubiKey extends ChoosableYubiKey {
  /** Address of the signature key, or `undefined` if the signature slot is empty. */
  readonly address: Hex | undefined;
}

/** A discovered YubiKey whose authentication slot holds a Bitcoin key. */
export interface BitcoinYubiKey extends ChoosableYubiKey {
  /** The native SegWit address of the key, on the configured network. */
  readonly address: string;
  /** The authentication key's public key, 33 bytes compressed. */
  readonly publicKey: Buffer;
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
  /** Timeout and settle delay. */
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

/** Work to run in a session whose card was checked to be the selected one, whatever its slots hold. */
export type VerifiedCardWork<T> = (transmit: Transmit, info: CardInfo) => Promise<T>;

/** Work to run in a session whose card was checked to be the selected key. */
export type VerifiedSessionWork<T> = (transmit: Transmit, identity: KeyIdentity) => Promise<T>;

/** Work to run in a session whose card was checked to hold the selected Bitcoin key. */
export type VerifiedBitcoinSessionWork<T> = (transmit: Transmit, identity: BitcoinKeyIdentity) => Promise<T>;

/** Digests to sign with the Bitcoin key after one PIN prompt, one touch each, in a session whose card is verified. */
export interface DigestSigningRequest {
  /** Sends APDUs to the connected card. */
  readonly transmit: Transmit;
  /** What the verified card reports: its PIN tries, KDF and Bitcoin public key. */
  readonly identity: BitcoinKeyIdentity;
  /** The 32-byte digests to sign, in order. */
  readonly digests: readonly Buffer[];
  /** The terminal for the PIN prompt and the stream for the notices. */
  readonly io: PromptIo;
}

/** A hash to sign after the PIN prompt, with the touch notice, in a session whose card is verified. */
export interface PinSigningRequest {
  /** Sends APDUs to the connected card. */
  readonly transmit: Transmit;
  /** What the verified card reports: its PIN tries, KDF and address. */
  readonly identity: KeyIdentity;
  /** The 32-byte hash to sign. */
  readonly hash: Hex;
  /** The terminal for the PIN prompt and the stream for the notices. */
  readonly io: PromptIo;
}

/** What the configuration key store needs: the YubiKey module and the command's streams and signals. */
export interface ConfigKeyStoreDependencies {
  /** Finds, chooses and opens the card. */
  readonly yubiKey: Pick<YubiKeyModule, 'discoverSetupCandidates' | 'select' | 'withVerifiedCard'>;
  /** The terminal, stderr and signals, for a run that has no interactive phase open yet. */
  readonly io: Pick<CommandIo, 'terminal' | 'stderr' | 'signals'>;
}

/** The YubiKey module: finds, chooses and opens YubiKeys, bound once to its PC/SC dependencies. */
export interface YubiKeyModule {
  /** Discovers the connected YubiKeys and applies the card policy to each (see `policyRefusal`). */
  readonly discoverCompliant: (oldFirmware: OldFirmwareRule) => Promise<DiscoveredYubiKey[]>;
  /** Discovers the connected YubiKeys for setup, empty slots included. */
  readonly discoverSetupCandidates: () => Promise<DiscoveredYubiKey<SelectableYubiKey>[]>;
  /** Discovers the connected YubiKeys with a Bitcoin key, applies the Bitcoin card policy, labels each by address. */
  readonly discoverBitcoin: (
    oldFirmware: OldFirmwareRule,
    network: BitcoinNetwork,
  ) => Promise<DiscoveredYubiKey<BitcoinYubiKey>[]>;
  /** Chooses one key: the `signer` match, or the user's pick. */
  readonly select: <K extends ChoosableYubiKey>(
    keys: readonly DiscoveredYubiKey<K>[],
    signer: string | undefined,
    io: PromptIo,
  ) => Promise<K>;
  /** Runs `work` in one exclusive session to the key, closed with a card reset. */
  readonly withSession: <T>(key: ChoosableYubiKey, access: SessionAccess, work: SessionWork<T>) => Promise<T>;
  /** As `withSession`, after checking the card is still the selected one; its signature slot may be empty. */
  readonly withVerifiedCard: <T>(
    key: SelectableYubiKey,
    access: SessionAccess,
    work: VerifiedCardWork<T>,
  ) => Promise<T>;
  /** As `withSession`, after checking the card is still the selected key. */
  readonly withVerifiedSession: <T>(
    key: AvailableYubiKey,
    access: SessionAccess,
    work: VerifiedSessionWork<T>,
  ) => Promise<T>;
  /** As `withSession`, after checking the card still holds the selected Bitcoin key. */
  readonly withVerifiedBitcoinSession: <T>(
    key: BitcoinYubiKey,
    access: SessionAccess,
    work: VerifiedBitcoinSessionWork<T>,
  ) => Promise<T>;
  /** Reads and verifies the user PIN, then signs the hash once the user touches the key. */
  readonly signWithPin: (request: PinSigningRequest) => Promise<Hex>;
  /** Reads and verifies the user PIN once, then signs each digest with the Bitcoin key, one touch each. */
  readonly signDigestsWithPin: (request: DigestSigningRequest) => Promise<Buffer[]>;
  /** The card side of the encrypted configuration: DO 0103 behind the user PIN. */
  readonly configKeyStore: (io: ConfigKeyStoreDependencies['io']) => ConfigKeyStore<PromptContext>;
}
