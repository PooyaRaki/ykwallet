import type { Address } from 'viem';
import type { SlotIdentity } from '#src/core/card/card.types.ts';
import type { DerivedKey } from '#src/core/crypto/crypto.types.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { KdfParameters } from '#src/core/openpgp/openpgp.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import type { ArgumentsCheck, CommandHandler } from '#src/core/router/router.types.ts';
import type { YubiKeyModule, SelectableYubiKey } from '#src/core/yubikey/yubikey.types.ts';
import type { CommandIo, TerminalIo, PromptContext, SignalHandlers } from '#src/core/terminal/terminal.types.ts';

/**
 * Where the key comes from: a new seed made on the host (it can be backed up), an existing seed phrase typed in to
 * restore a key, or the card (it cannot be backed up).
 */
export type KeyOrigin = 'seed' | 'restore' | 'card';

/** The origins whose key is derived on the host from a seed phrase and imported. */
export type SeedOrigin = Exclude<KeyOrigin, 'card'>;

/** The key setup puts on the card: one derived from a seed, to import, or one the card generates itself. */
export type KeySource = { readonly origin: SeedOrigin; readonly key: DerivedKey } | { readonly origin: 'card' };

/** The settings this run switches on (settings already on are never asked, so they are `false`). */
export interface SettingsPlan {
  /** Turn on the PIN key derivation (iterated-salted S2K, SHA-256). */
  readonly enableKdf: boolean;
  /** Set the signature touch policy to `fixed`; never asked, `true` unless the card already has `fixed`. */
  readonly setTouchFixed: boolean;
  /** Make the user PIN valid for one signature only. */
  readonly setPinOnce: boolean;
}

/** What the user chose before anything is written: where the key is made, and which settings to switch on. */
export interface SetupChoices {
  /** Where the key is made. */
  readonly origin: KeyOrigin;
  /** The settings to switch on. */
  readonly settings: SettingsPlan;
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

/** What a new PIN of one kind must satisfy, and how it is prompted. */
export interface NewPinRules {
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

/** The wording of one optional card setting. */
export interface SettingCopy {
  /** The question that offers the setting. */
  readonly question: string;
  /** The line shown instead when the card already has it. */
  readonly alreadyOn: string;
}

/** What a PIN on the card is during the write: as before the run, reset to its factory default, or the new one. */
export type PinState = 'unchanged' | 'factory' | 'new';

/** What each PIN on the card is during the write. */
export interface PinStates {
  readonly user: PinState;
  readonly admin: PinState;
}

/** Everything the card writer needs. The owner destroys the key and zeroes the PINs afterwards. */
export interface SetupPlan {
  /** The settings to switch on. */
  readonly settings: SettingsPlan;
  /** The admin PIN on the card and the new PINs to set. */
  readonly pins: PinPlan;
  /** The card's KDF parameters before this run. */
  readonly kdf: KdfParameters;
  /** The key to put on the card: a derived key to import, or one the card generates. */
  readonly keySource: KeySource;
  /** Key creation time in Unix seconds (unsigned 32-bit), used for the fingerprint and the generation time. */
  readonly createdAt: number;
  /** Source of the fresh KDF salts. */
  readonly random: RandomBytes;
}

/** How the card write went once the key is on the card. */
export interface WriteOutcome {
  /** The 65-byte uncompressed public key now in the signature slot (0x04 prefix). */
  readonly publicKey: Buffer;
  /** The first step after the key that failed, or `undefined` when every step succeeded. */
  readonly failedStep: KeySettingStep | undefined;
}

/** What the card writer needs from the command around it. */
export interface WriteHooks {
  /** Holds termination signals back while the key slot is being rewritten. */
  readonly deferWhile: SignalHandlers['deferWhile'];
  /** Shows a short progress line (without a trailing newline). Never given a secret. */
  readonly progress: (line: string) => void;
}

/** One step of the card write. */
export interface WriteStep {
  /** Short name used in error messages, e.g. `fingerprint`. */
  readonly name: string;
  /** Progress line shown before the step, e.g. `Importing the key…`. */
  readonly progress: string;
}

/** The write steps that follow the key import or generation; each names its text in `SETUP_MESSAGES.writeStep`. */
export type KeySettingStep = 'fingerprint' | 'generationTime' | 'touch' | 'pinOnce';

/** One PUT DATA that follows the key import or generation. */
export interface KeySettingWrite {
  /** The step, which picks its progress line and its name in errors. */
  readonly step: KeySettingStep;
  /** The data object tag (P2). */
  readonly tag: number;
  /** The new value. */
  readonly data: Buffer;
}

/**
 * Runs one write step that comes before the key step, and on failure throws an error that names the step and says
 * what the PINs are now.
 *
 * @param {WriteStep} step - The step being run.
 * @param {() => Promise<void>} work - The card commands of the step.
 * @param {Partial<PinStates>} [changes] - What the step, once it succeeds, has made of the PINs (none by default).
 */
export type PinStep = (step: WriteStep, work: () => Promise<void>, changes?: Partial<PinStates>) => Promise<void>;

/** What the setup module is built from: the process streams and signals, the YubiKey module, randomness and a clock. */
export interface SetupModuleDependencies extends CommandIo {
  /** Finds, chooses and opens YubiKeys. */
  readonly yubiKey: YubiKeyModule;
  /** Source of the entropy, the sealing key and the KDF salts (`node:crypto` randomBytes in production). */
  readonly random: RandomBytes;
  /** The current time in milliseconds since the Unix epoch, for the key creation time (`Date.now` in production). */
  readonly now: () => number;
  /** The configuration: only whether it is encrypted, and with which card's key, is read. */
  readonly config: ConfigModule<PromptContext>;
}

/** The card's identity as setup reads it, and whether wiping it would also wipe the configuration's key. */
export interface SetupSlot extends SlotIdentity {
  /** Whether the card holds the key of the encrypted configuration (its DO 0103), which a reset wipes. */
  readonly holdsConfigKey: boolean;
}

/** What the setup session needs. */
export interface SetupSessionContext {
  /** Source of the entropy, the sealing key and the KDF salts. */
  readonly random: RandomBytes;
  /** The current time in milliseconds since the Unix epoch. */
  readonly now: () => number;
  /** The raw terminal and stderr, for the prompts and the seed. */
  readonly io: TerminalIo;
  /** The YubiKey chosen during discovery. */
  readonly yubiKey: SelectableYubiKey;
  /** Holds termination signals back while the key slot is being rewritten. */
  readonly deferWhile: SignalHandlers['deferWhile'];
  /** Whether the selected card holds the key of the encrypted configuration. */
  readonly holdsConfigKey: boolean;
}

/** What the check after the write found, once the key read back is the generated one. */
export interface SetupCheck {
  /** Name of the first chosen setting that reads back off (e.g. `touch policy`), or `undefined` when all are on. */
  readonly settingOff: string | undefined;
  /** The `ykwallet safe sign` policy violations the card has now (settings left off, or not written). */
  readonly policyGaps: readonly string[];
}

/** How a setup run ended, once the key is on the card and checked. */
export interface SetupResult extends SetupCheck {
  /** The EIP-55 checksummed address of the new key. */
  readonly address: Address;
  /** The first step after the key import or generation that failed, or `undefined` when all succeeded. */
  readonly failedStep: KeySettingStep | undefined;
  /** Where the key came from; picks the note under the address. */
  readonly origin: KeyOrigin;
}

/** Which danger box warns that the card is about to be wiped: before the final admin PIN try, or on a blocked card. */
export type WipeWarningKind = 'lastTry' | 'blocked';

/** How the admin PIN entry ended: the card accepted a PIN (the caller zeroes it), or the PIN is now blocked. */
export type AdminPinEntry =
  | { readonly kind: 'verified'; readonly adminPin: Buffer }
  /** `warned` is `true` only when the try that blocked it was the one shown with the final-try warning. */
  | { readonly kind: 'blocked'; readonly warned: boolean };

/** The `setup` module: its command, as its route registers it. */
export interface SetupModule {
  /** Runs the command with the arguments after its path. */
  readonly run: CommandHandler;
  /** Validates those arguments without running the command. */
  readonly check: ArgumentsCheck;
}
