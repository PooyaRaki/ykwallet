import type { Hex, Address } from 'viem';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import type { FakeContext } from '#src/testing/fake-context.ts';
import type { FakeSignals } from '#src/testing/fake-signals.ts';
import type { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { AllowedCommand } from '#src/core/apdu/apdu.types.ts';
import type { WriteHooks } from '#src/modules/setup/setup.types.ts';
import type { KdfParameters } from '#src/core/openpgp/openpgp.types.ts';

// Adds to Vitest's types: the run's faker seed to what `provide` and `inject` carry, and the matchers of
// `string-matchers.ts` to the type of `expect(...)`.
declare module 'vitest' {
  interface ProvidedContext {
    /** The faker seed of the whole run, chosen once by `faker-seed-reporter.ts`. */
    fakerSeed: number;
  }

  interface Matchers<R extends void | Promise<void> = void | Promise<void>, T = unknown> {
    /** Passes when the received string starts with `prefix`. */
    toStartWith: (prefix: string) => R;
    /** Passes when the received string ends with `suffix`. */
    toEndWith: (suffix: string) => R;
  }
}

/** The transaction JSON, as JSON values. */
export type TransactionJson = Record<string, unknown>;

/** The values a test file's Safe transactions share: an ERC-20 transfer from one Safe, drawn once per file. */
export interface SafeTxFixture {
  /** The Safe that sends the transaction. */
  readonly safeAddress: Address;
  /** The ERC-20 token contract the transfer calls. */
  readonly tokenAddress: Address;
  /** The recipient of the transfer. */
  readonly recipient: Address;
  /** The Safe nonce, as a decimal string. */
  readonly nonce: string;
  /** The amount of the transfer, in token units. */
  readonly transferAmount: bigint;
  /** ERC-20 `transfer(recipient, transferAmount)` calldata. */
  readonly transferData: Hex;
}

/** An inner MultiSend transaction, as packed by the test fixtures. */
export interface PackableTransaction {
  readonly operation: number;
  readonly to: Address;
  readonly value: bigint;
  readonly data: Hex;
}

/** Settings of a fake card. */
export interface FakeCardOptions {
  /** The 32-byte private key; random by default. */
  readonly privateKey?: Buffer;
  /** Serial, 8 upper-case hex digits; random by default. */
  readonly serial?: string;
  /** Firmware version bytes (GET VERSION response), hex. */
  readonly firmware?: string;
  /** UIF (touch policy) response, hex. */
  readonly uif?: string;
  /** PW status response, hex. */
  readonly pwStatus?: string;
  /** The 20-byte signature key fingerprint (first part of DO C5); random by default. All zero alone is not an empty slot. */
  readonly fingerprint?: Buffer;
  /** An empty signature slot: an all-zero fingerprint, and READ PUBLIC KEY answers 6A88. `false` by default. */
  readonly emptySlot?: boolean;
  /** The signature slot holds a key on another curve (such as a GPG key), not an Ethereum key. */
  readonly foreignKey?: boolean;
  /** Remaining admin PIN tries in the default PW status; 3 by default. */
  readonly adminPinTries?: number;
  /** What private-use DO 0103 holds at first; empty by default. */
  readonly configKeyDo?: Buffer;
  /** VERIFY response, hex. */
  readonly verifyResponse?: string;
  /** How many VERIFYs the card accepts before the {@link wrongPins} it refuses; 0 by default. */
  readonly acceptedPins?: number;
  /** How many VERIFYs the card refuses as a wrong PIN (6982, one try spent each) before it accepts one; 0 by default. */
  readonly wrongPins?: number;
  /** The KDF-DO (GET DATA F9 answer, without the status word); KDF on with random salts by default. */
  readonly kdfDo?: Buffer;
  /** The key PSO:CDS signs with, when it is not the key the card reports (a counterfeit card); `privateKey` by default. */
  readonly signingKey?: Buffer;
  /** Awaited before answering PSO:CDS or INTERNAL AUTHENTICATE (simulates the touch wait); a rejection fails it. */
  readonly beforeSign?: () => Promise<void>;
  /** The 32-byte private key of the authentication slot (the Bitcoin key); random by default. */
  readonly authPrivateKey?: Buffer;
  /** The key INTERNAL AUTHENTICATE signs with, for a counterfeit card; `authPrivateKey` by default. */
  readonly authSigningKey?: Buffer;
  /** UIF (touch policy) of the authentication key (GET DATA D8 response), hex; `02 20` (fixed) by default. */
  readonly authUif?: string;
  /** An empty authentication slot: an all-zero fingerprint, and its READ PUBLIC KEY answers 6A88. */
  readonly emptyAuthSlot?: boolean;
  /** The authentication slot holds a key on another curve (such as an SSH key), not a Bitcoin key. */
  readonly foreignAuthKey?: boolean;
  /** INTERNAL AUTHENTICATE answers the high-S form of its signature, as a card may. `false` by default. */
  readonly highS?: boolean;
}

/** A fake OpenPGP card. */
export interface FakeCard {
  readonly transmit: Transmit;
  /** APDU headers (CLA INS P1 P2, upper-case hex) received, in order. */
  readonly headers: string[];
  /** The data field of every VERIFY APDU, copied at the time it was received. */
  readonly verifiedPins: Buffer[];
  /** Address of the card's signature key. */
  readonly address: Hex;
  /** The authentication (Bitcoin) key's public key, 33 bytes compressed. */
  readonly bitcoinPublicKey: Buffer;
  /** Serial the card reports. */
  readonly serial: string;
  /** The KDF the card reports, to derive the PIN verifier a test expects in VERIFY. */
  readonly kdf: KdfParameters;
  /** A copy of what private-use DO 0103 holds now. */
  readonly configKeyDo: () => Buffer;
  /** Resets the card, as ending a PC/SC connection does: every PIN verification is forgotten. */
  readonly reset: () => void;
}

/** Behaviour of a fake reader. */
export interface FakeReaderOptions {
  /** Card behind the reader (a signing or a setup fake). */
  readonly card?: Pick<FakeCard, 'transmit'> & Partial<Pick<FakeCard, 'reset'>>;
  /** Error returned by connect (e.g. a sharing violation). */
  readonly connectError?: Error;
  /** Error returned by disconnect. */
  readonly disconnectError?: Error;
}

/** Result of one CLI run. */
export interface Run {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly terminal: FakeTerminal;
  readonly contexts: FakeContext[];
  readonly signals: FakeSignals;
  /** Every allowlist the run's card sessions were used with, each once, in the order of first use. */
  readonly allowlists: readonly (readonly AllowedCommand[])[];
}

/** Which VERIFYs a fake card refuses. */
export type PinScript = Pick<FakeCardOptions, 'wrongPins' | 'acceptedPins'>;

/** What a fake card remembers while it answers. */
export interface FakeCardMemory {
  /** Headers (CLA INS P1 P2, upper-case hex) received. */
  readonly headers: string[];
  /** The PIN bytes of every VERIFY received. */
  readonly verifiedPins: Buffer[];
  /** The key of the configuration (DO 0103), empty when unset. */
  configKeyDo: Buffer;
  /** Whether a VERIFY in mode 81 succeeded since the last signature and reset: PSO:CDS uses it up. */
  isSignatureUnlocked: boolean;
  /** Whether a VERIFY in mode 82 succeeded since the last reset, which unlocks DO 0103 and INTERNAL AUTHENTICATE. */
  isOtherUnlocked: boolean;
}

/** Records the APDUs passed to transmit: the live buffer and a copy taken at transmit time. */
export interface Recorded {
  readonly transmit: Transmit;
  readonly live: Buffer[];
  readonly copies: Buffer[];
}

/** Settings of a fake card for setup. */
export interface FakeSetupCardOptions {
  /** The admin PIN on the card; random by default, or the factory PIN when `kdfDo` is given. */
  readonly adminPin?: Buffer;
  /** A KDF-DO already on the card; its initial hashes become the PINs (the factory PINs under that KDF). */
  readonly kdfDo?: Buffer;
  /** Remaining user PIN tries; 3 by default. */
  readonly userPinTries?: number;
  /** Remaining admin PIN tries; 3 by default. */
  readonly adminPinTries?: number;
  /** Firmware version bytes (GET VERSION response without the status word), hex; `05 07 02` by default. */
  readonly firmware?: string;
  /** Public key already in the signature slot; empty slot by default. */
  readonly publicKey?: Buffer;
  /** Public key already in the authentication slot; empty slot by default. Its fingerprint is random. */
  readonly authPublicKey?: Buffer;
  /** Signature key fingerprint on the card (DO C7); all zero without `publicKey`, random with it, by default. */
  readonly fingerprint?: Buffer;
  /** Touch policy UIF value on the card; `00 20` (off) by default. */
  readonly uif?: Buffer;
  /** Touch policy UIF value of the authentication key on the card (DO D8); `00 20` (off) by default. */
  readonly authUif?: Buffer;
  /** Whether the PIN is already valid for one signature only; `false` by default. */
  readonly pinOnce?: boolean;
  /** What a Resetting Code already on the card must carry (DO D3); none by default. */
  readonly resettingCode?: Buffer;
  /** Once the slot holds a key, answer READ PUBLIC KEY with this key instead (a card that lies). */
  readonly readBackPublicKey?: Buffer;
  /** Once the authentication slot holds a key, answer its READ PUBLIC KEY with this key instead (a card that lies). */
  readonly readBackAuthPublicKey?: Buffer;
  /** Header (CLA INS P1 P2, upper-case hex) of the command to fail with SW 6581. */
  readonly failOn?: string;
  /** How many times `failOn` fails before it succeeds; every time by default. */
  readonly failTimes?: number;
  /** How many `failOn` commands succeed before the first failure; none by default. */
  readonly failAfter?: number;
  /** Header of a PUT DATA the card answers with 9000 but does not apply (a setting that reads back off). */
  readonly ignoreWrite?: string;
}

/** What a fake setup card holds; tests read it to see what was written. */
export interface FakeSetupCardState {
  /** What VERIFY / CHANGE REFERENCE DATA for PW3 must carry (the PIN, or its KDF hash). */
  adminVerifier: Buffer;
  /** What the user PIN verifier was last set to. */
  userVerifier: Buffer;
  adminPinTries: number;
  userPinTries: number;
  /** TERMINATE DF was accepted; only SELECT and ACTIVATE FILE are answered until ACTIVATE FILE. */
  terminated: boolean;
  /** PW3 has been verified since the last PIN or KDF change. */
  adminVerified: boolean;
  kdfDo: Buffer;
  /** Algorithm attributes of the signature key (DO C1). */
  attributes: Buffer | undefined;
  /** Public key in the signature slot. */
  publicKey: Buffer | undefined;
  /** Signature key fingerprint (DO C7); all zero for an empty slot. */
  fingerprint: Buffer;
  /** Signature key generation time (DO CE). */
  generationTime: Buffer | undefined;
  /** Touch policy UIF value (DO D6). */
  uif: Buffer;
  /** Touch policy UIF value of the authentication key (DO D8). */
  authUif: Buffer;
  /** Algorithm attributes of the authentication key (DO C3). */
  authAttributes: Buffer | undefined;
  /** Public key in the authentication slot (the Bitcoin key). */
  authPublicKey: Buffer | undefined;
  /** Authentication key fingerprint (DO C9); all zero for an empty slot. */
  authFingerprint: Buffer;
  /** Authentication key generation time (DO D0). */
  authGenerationTime: Buffer | undefined;
  /** First PW status byte: 00 valid once, 01 valid for several signatures. */
  pinValidity: number;
  /** What RESET RETRY COUNTER with the Resetting Code must carry (DO D3); `undefined` when there is none. */
  resettingCode: Buffer | undefined;
}

/** What the command handlers of a fake setup card work on: its settings, its state and its fixed identity. */
export interface FakeSetupCardModel {
  readonly options: FakeSetupCardOptions;
  readonly state: FakeSetupCardState;
  /** The serial number, as 8 upper-case hex digits. */
  readonly serial: string;
  /** The decryption key fingerprint, which setup never changes. */
  readonly decryptionFingerprint: Buffer;
}

/** A stateful fake OpenPGP card that answers the setup commands, and refuses anything off the setup allowlist. */
export interface FakeSetupCard {
  readonly transmit: Transmit;
  /** APDU headers (CLA INS P1 P2, upper-case hex) received, in order. */
  readonly headers: string[];
  /** The admin PIN the card starts with (the factory PIN when `kdfDo` is given). */
  readonly adminPin: Buffer;
  readonly state: FakeSetupCardState;
  /** The card serial, 8 upper-case hex digits. */
  readonly serial: string;
}

/** A fake setup card behind one reader, used for both discovery and the session. */
export interface SetupCardInReader {
  readonly card: FakeSetupCard;
  readonly reader: FakeReader;
}

/** Write hooks that record what the card writer showed. */
export interface RecordingHooks extends WriteHooks {
  /** The progress lines, in order. */
  readonly lines: string[];
}

/** Write hooks and a transmit that log card commands and signal holds in one list. */
export interface SignalHoldLog {
  readonly hooks: WriteHooks;
  readonly transmit: Transmit;
  /** APDU headers (CLA INS P1 P2, upper-case hex), `signals held` and `signals handled`, in the order they happened. */
  readonly events: string[];
}

/** The two fields of `package.json` the CLI reads. */
export interface FakePackageJson {
  /** The package version, semantic. */
  readonly version: string;
  /** The supported Node.js, written `>=major.minor.patch`. */
  readonly engines: { readonly node: string };
}

/** What a scripted prompt run produced. */
export interface PromptRun<T> {
  /** The prompt's result, or why it failed. */
  readonly settled: PromiseSettledResult<T>;
  /** Everything the prompts wrote to stderr. */
  readonly screen: string;
  /** The byte chunks written to stderr, by reference, as the step left them. */
  readonly screenBytes: readonly Uint8Array[];
}

/** The calls of {@link PcscNative} a test can make fail once. */
export type FailingCall =
  'establishContext' | 'listReaders' | 'getStatusChange' | 'connect' | 'transmit' | 'disconnect';
