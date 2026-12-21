// The flow of `ykwallet setup`, from the key choice to the checked card. It knows nothing of arguments or stdout.
import { publicKeyToAddress } from 'viem/accounts';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { deriveSigningKeys } from '#src/core/crypto/seed.ts';
import { createMnemonic } from '#src/core/crypto/mnemonic.ts';
import { sectionHeading } from '#src/core/terminal/layout.ts';
import { showSeed } from '#src/modules/setup/seed-display.ts';
import { checkSetup } from '#src/modules/setup/setup-check.ts';
import { writeSetup } from '#src/modules/setup/card-writer.ts';
import { keysOnCard } from '#src/modules/setup/keys-on-card.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { SETUP_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { firmwareViolation } from '#src/core/card/card-policy.ts';
import { readSeedPhrase } from '#src/modules/setup/seed-entry.ts';
import { planSettings } from '#src/modules/setup/setup-choices.ts';
import type { DerivedKeys } from '#src/core/crypto/crypto.types.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import { resetOpenPgpCard } from '#src/modules/setup/card-reset.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { writeLine, painterFor } from '#src/core/terminal/painter.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import type { CardInfo, SlotIdentity } from '#src/core/card/card.types.ts';
import { DEFAULT_CONFIG_FILE } from '#src/core/config/config.constants.ts';
import type { SelectableYubiKey } from '#src/core/yubikey/yubikey.types.ts';
import { readCheckedAdminPin } from '#src/modules/setup/admin-pin-entry.ts';
import type { InteractivePhase } from '#src/core/terminal/terminal.types.ts';
import { askKeyOrigin, confirmNoBackup } from '#src/modules/setup/key-origin.ts';
import { readPinPlan, askPassphrase } from '#src/modules/setup/setup-secrets.ts';
import { readSlotIdentity, readAuthenticationKey } from '#src/core/card/card-identity.ts';
import { KEY_ONLY_CHECK, MILLISECONDS_PER_SECOND } from '#src/modules/setup/setup.constants.ts';
import { isWipeConfirmed, showWipeWarning, confirmOverwrite } from '#src/modules/setup/setup-confirm.ts';
import type {
  PinPlan,
  KeyOrigin,
  KeySource,
  SetupPlan,
  SetupSlot,
  SeedOrigin,
  WriteHooks,
  SetupResult,
  SetupChoices,
  SetupSessionContext,
  SetupModuleDependencies,
} from '#src/modules/setup/setup.types.ts';

/**
 * Refuses a card that setup must not write: another card than the one selected, or firmware older than 5.7.0
 * (EUCLEAK). A blocked admin PIN is not refused here: setup offers to wipe the card.
 *
 * @param {SelectableYubiKey} yubiKey - The YubiKey selected during discovery.
 * @param {CardInfo} info - What the card in the session reports.
 *
 * @throws {Error} Naming the reason.
 */
function assertCardCanBeSetUp(yubiKey: SelectableYubiKey, info: CardInfo): void {
  if (info.serial !== yubiKey.serial) {
    throw new Error(SETUP_MESSAGES.keyChanged(yubiKey.readerName));
  }
  const oldFirmware = firmwareViolation(info);
  if (oldFirmware !== undefined) {
    throw new Error(oldFirmware);
  }
}

/**
 * The Bitcoin network of the address setup prints. An encrypted configuration is not unlocked for it, since setup must
 * also run when the card holding its key is lost or blocked: the default network is used, and a notice says so.
 *
 * @param {SetupModuleDependencies} deps - The configuration and stderr.
 *
 * @returns {Promise<BitcoinNetwork>} The network.
 * @throws {Error} If the environment or a plain configuration is invalid.
 */
async function readNetwork(deps: SetupModuleDependencies): Promise<BitcoinNetwork> {
  if ((await deps.config.state()).kind === 'encrypted') {
    writeLine(deps.stderr, `${EMOJI.settings} ${SETUP_MESSAGES.networkUnread}`, 'muted');
    return DEFAULT_CONFIG_FILE.bitcoin.network;
  }
  return (await deps.config.load()).bitcoin.network;
}

/**
 * Tells whether the selected card holds the key of the encrypted configuration, so a wipe warns that the configuration
 * goes with it. It reads only the file's readable marker: no card, no PIN.
 *
 * @param {SelectableYubiKey} yubiKey - The card selected for setup.
 * @param {SetupModuleDependencies} deps - The configuration.
 *
 * @returns {Promise<boolean>} `true` when the configuration is encrypted with this card's key.
 */
async function isConfigCard(yubiKey: SelectableYubiKey, deps: SetupModuleDependencies): Promise<boolean> {
  const state = await deps.config.state();
  return state.kind === 'encrypted' && state.card === yubiKey.serial;
}

/**
 * Wipes the card's OpenPGP app, with signals held back so it cannot stop half way, then ends the run: setup stops and
 * the user runs it again on the blank card.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card in the session.
 * @param {SetupSessionContext} context - Random source, terminal and signal deferral.
 *
 * @returns {Promise<never>} Never: it always throws.
 * @throws {Error} `SETUP_MESSAGES.cardReset` once the card is wiped, or why the reset failed.
 */
async function wipeCard(transmit: Transmit, context: SetupSessionContext): Promise<never> {
  context.io.stderr.write(`  ${EMOJI.step} ${SETUP_MESSAGES.resetProgress}\n`);
  await context.deferWhile(() => resetOpenPgpCard(transmit, context.random));
  throw new Error(SETUP_MESSAGES.cardReset);
}

/**
 * Shows the blocked-PIN warning and wipes the card only if the user answers `y`.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card in the session.
 * @param {SetupSlot} slot - The address of the key in the signature slot, and whether the card holds the
 * configuration's key, for the warning.
 * @param {SetupSessionContext} context - Random source, terminal and signal deferral.
 *
 * @returns {Promise<never>} Never: it always throws.
 * @throws {Error} `SETUP_MESSAGES.aborted` on any answer but `y`, else as {@link wipeCard}.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function offerWipe(transmit: Transmit, slot: SetupSlot, context: SetupSessionContext): Promise<never> {
  showWipeWarning('blocked', slot, context.io);
  if (!(await isWipeConfirmed(context.io))) {
    throw new Error(SETUP_MESSAGES.aborted);
  }
  return await wipeCard(transmit, context);
}

/**
 * Zeroes every PIN buffer of the plan.
 *
 * @param {PinPlan} pins - The PINs typed for this run.
 */
function zeroPins(pins: PinPlan): void {
  pins.adminPin.fill(0);
  pins.newAdminPin?.fill(0);
  pins.newUserPin?.fill(0);
}

/**
 * Builds what the card writer needs from the command: signal deferral and progress on stderr.
 *
 * @param {SetupSessionContext} context - Stderr and the signal handlers.
 *
 * @returns {WriteHooks} The hooks.
 */
function writeHooks(context: SetupSessionContext): WriteHooks {
  return {
    deferWhile: context.deferWhile,
    progress: (line: string) => context.io.stderr.write(`  ${EMOJI.step} ${line}\n`),
  };
}

/**
 * Reads the passphrase of a seed and derives the Ethereum and Bitcoin keys from the seed's words and the passphrase
 * (sealed in memory). The passphrase buffer is zeroed on every path.
 *
 * @param {Uint16Array} words - Indices into the English wordlist; left unchanged, the caller zeroes them.
 * @param {SeedOrigin} origin - Whether the seed is new or restored, for the prompt.
 * @param {SetupSessionContext} context - Random source and terminal.
 *
 * @returns {Promise<DerivedKeys>} The derived keys; the caller destroys them.
 * @throws {Error} If the prompt is refused or cancelled, or the words are not a valid mnemonic.
 */
async function deriveWithPassphrase(
  words: Uint16Array,
  origin: SeedOrigin,
  context: SetupSessionContext,
): Promise<DerivedKeys> {
  const passphrase = await askPassphrase(origin, context.io);
  try {
    return await deriveSigningKeys(words, passphrase, context.random);
  } finally {
    passphrase.fill(0);
  }
}

/**
 * Destroys both sealed keys of a seed.
 *
 * @param {DerivedKeys} keys - The Ethereum and Bitcoin keys.
 */
function destroyKeys(keys: DerivedKeys): void {
  keys.ethereum.key.destroy();
  keys.bitcoin.key.destroy();
}

/**
 * Makes the 24-word mnemonic, reads the passphrase, derives the keys from them (sealed in memory) and shows the words
 * until the user has them on paper. The passphrase buffer and the word indices are zeroed on every path; the words
 * never exist as a string.
 *
 * @param {SetupSessionContext} context - Random source and terminal.
 *
 * @returns {Promise<DerivedKeys>} The derived keys; the caller destroys them.
 * @throws {Error} If a prompt is refused or cancelled; the derived keys are then already destroyed.
 */
async function prepareSeedKeys(context: SetupSessionContext): Promise<DerivedKeys> {
  const words = createMnemonic(context.random);
  try {
    const derived = await deriveWithPassphrase(words, 'seed', context);
    try {
      await showSeed(words, context.io);
    } catch (error) {
      destroyKeys(derived);
      throw error;
    }
    return derived;
  } finally {
    words.fill(0);
  }
}

/**
 * Reads the 24 words of an existing seed phrase, then its passphrase, and derives the keys from them (sealed in
 * memory). The words come first, so a phrase with a wrong checksum stops setup before the passphrase is typed. The
 * passphrase buffer and the word indices are zeroed on every path; the words never exist as a string.
 *
 * @param {SetupSessionContext} context - Random source and terminal.
 *
 * @returns {Promise<DerivedKeys>} The restored keys; the caller destroys them.
 * @throws {Error} If the phrase is invalid, or a prompt is refused or cancelled; nothing is derived then.
 */
async function prepareRestoredKeys(context: SetupSessionContext): Promise<DerivedKeys> {
  const words = await readSeedPhrase(context.io);
  try {
    return await deriveWithPassphrase(words, 'restore', context);
  } finally {
    words.fill(0);
  }
}

/**
 * Step 8 of {@link runSetupCommand}: new seed-backed keys and their paper backup, keys restored from their seed phrase,
 * or the confirmation that keys generated on the card have no backup. Nothing is written to the card here.
 *
 * @param {KeyOrigin} origin - Where the user chose to make the key.
 * @param {SetupSessionContext} context - Random source and terminal.
 *
 * @returns {Promise<KeySource>} The keys to put on the card; derived keys must be destroyed by the caller.
 * @throws {Error} If a prompt is refused or cancelled.
 */
async function prepareKey(origin: KeyOrigin, context: SetupSessionContext): Promise<KeySource> {
  if (origin === 'card') {
    await confirmNoBackup(context.io);
    return { origin: 'card' };
  }
  if (origin === 'restore') {
    return { origin, keys: await prepareRestoredKeys(context) };
  }
  return { origin, keys: await prepareSeedKeys(context) };
}

/**
 * Writes the card and checks what it reads back.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card in the session.
 * @param {SetupSessionContext} context - Clock, terminal and signal handlers.
 * @param {SetupPlan} plan - What to write: the settings, the PINs and the key.
 * @param {KeyOrigin} origin - Where the key was made, for the check and the result.
 *
 * @returns {Promise<SetupResult>} The new keys' addresses, the step that failed after the key or the chosen setting
 * that reads back off (if any), and the policy items the card still misses.
 * @throws {Error} If a write fails before the key is on the card, the key read back is not the one setup put there,
 * or a read fails.
 */
async function writeAndCheck(
  transmit: Transmit,
  context: SetupSessionContext,
  plan: SetupPlan,
  origin: KeyOrigin,
): Promise<SetupResult> {
  context.io.stderr.write(sectionHeading(`${EMOJI.write} ${SETUP_MESSAGES.writeTitle}`, painterFor(context.io.stderr)));
  const { publicKeys, failedStep } = await writeSetup(transmit, plan, writeHooks(context));
  const address = publicKeyToAddress(bufferToHex(publicKeys.signature));
  const expected = { ethereum: address, bitcoin: publicKeys.authentication };
  const check = await checkSetup(transmit, expected, failedStep === undefined ? plan.settings : KEY_ONLY_CHECK, origin);
  const bitcoinAddress = p2wpkhAddress(publicKeys.authentication, context.network);
  return { address, bitcoinAddress, failedStep, origin, ...check };
}

/**
 * Zeroes the PINs of a run and destroys its sealed keys, if it has any.
 *
 * @param {PinPlan} pins - The PINs typed for this run.
 * @param {KeySource | undefined} keySource - The key prepared for the card, if it got that far.
 */
function releaseSecrets(pins: PinPlan, keySource: KeySource | undefined): void {
  zeroPins(pins);
  if (keySource !== undefined && keySource.origin !== 'card') {
    destroyKeys(keySource.keys);
  }
}

/**
 * Steps 7 to 10 of {@link runSetupCommand}: the PINs, the key (a seed and its backup, or the no-backup confirmation),
 * the write and the check. Every PIN and passphrase buffer is zeroed and a sealed key destroyed when this returns or
 * throws.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card in the session.
 * @param {SetupSessionContext} context - Random source, clock, terminal and signal handlers.
 * @param {SetupSlot} slot - What the card reported at the start of the session, the key in its slot, and whether it
 * holds the configuration's key.
 * @param {SetupChoices} choices - Where to make the key, and the settings to switch on.
 *
 * @returns {Promise<SetupResult>} The new key's address, the step that failed after the key or the chosen setting
 * that reads back off (if any), and the policy items the card still misses.
 * @throws {Error} If a prompt is refused or cancelled, a write fails before the key is on the card, the key read back
 * is not the one setup put there, or a read fails.
 */
async function createAndWriteKey(
  transmit: Transmit,
  context: SetupSessionContext,
  slot: SetupSlot,
  choices: SetupChoices,
): Promise<SetupResult> {
  const entry = await readCheckedAdminPin(transmit, slot, context.io);
  if (entry.kind === 'blocked') {
    return entry.warned ? await wipeCard(transmit, context) : await offerWipe(transmit, slot, context);
  }
  const pins = await readPinPlan(entry.adminPin, choices.settings, context.io);
  let keySource: KeySource | undefined;
  try {
    keySource = await prepareKey(choices.origin, context);
    const plan = {
      settings: choices.settings,
      pins,
      kdf: slot.info.kdf,
      keySource,
      createdAt: Math.floor(context.now() / MILLISECONDS_PER_SECOND),
      random: context.random,
    };
    return await writeAndCheck(transmit, context, plan, choices.origin);
  } finally {
    releaseSecrets(pins, keySource);
  }
}

/**
 * Reads the authentication slot and, when either slot holds a key, names each and requires `overwrite`.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card in the session.
 * @param {SlotIdentity} slot - The card and its signature slot.
 * @param {SetupSessionContext} context - The terminal and the Bitcoin network.
 *
 * @throws {Error} If the read fails, or the user does not type `overwrite`.
 */
async function confirmKeysOnCard(transmit: Transmit, slot: SlotIdentity, context: SetupSessionContext): Promise<void> {
  const keys = keysOnCard(slot, await readAuthenticationKey(transmit));
  if (keys !== undefined) {
    await confirmOverwrite(keys, context.io);
  }
}

/**
 * Steps 3 to 10 of {@link runSetupCommand}, inside the exclusive card session.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card in the session.
 * @param {SetupSessionContext} context - Random source, clock, terminal, selected key and signal handlers.
 *
 * @returns {Promise<SetupResult>} How the run ended once the key is on the card and checked.
 * @throws {Error} If the card is refused, a prompt is refused or cancelled, or a write or the check fails.
 */
async function setUpInSession(transmit: Transmit, context: SetupSessionContext): Promise<SetupResult> {
  const { io } = context;
  const slot = { ...(await readSlotIdentity(transmit)), holdsConfigKey: context.holdsConfigKey };
  assertCardCanBeSetUp(context.yubiKey, slot.info);
  if (slot.info.adminPinTriesLeft === 0) {
    return await offerWipe(transmit, slot, context);
  }
  await confirmKeysOnCard(transmit, slot, context);
  const origin = await askKeyOrigin(io);
  const settings = planSettings(slot.info, io.stderr);
  return await createAndWriteKey(transmit, context, slot, { origin, settings });
}

/**
 * Sets up a YubiKey for signing, with the terminal already in raw mode. The flow:
 *
 * 0. Load a plain configuration, for the Bitcoin network (a broken file stops setup before any card is touched). An
 *    encrypted one stays locked, and the address is shown for mainnet.
 * 1. Discover the connected YubiKeys, read-only (an empty signature slot is a valid choice), and let the user pick one.
 * 2. Open one exclusive session to it (setup allowlist), check it is still the same card, and refuse firmware older
 *    than 5.7.0 or a blocked admin PIN.
 * 3. If either slot holds a key, name each (the Ethereum and Bitcoin addresses, or another key such as an SSH key in
 *    the authentication slot) and require the user to type `overwrite`.
 * 4. Ask where the key comes from: on this computer from a new seed (`1`, it can be backed up), on the YubiKey (`2`,
 *    it cannot), or restored from an existing seed phrase (`3`). There is no default.
 * 5. Offer each setting that is not on yet (PIN valid for one signature; the KDF and touch `fixed` are set without
 *    asking); nothing is written yet.
 * 6. Read the admin PIN, then offer a new admin PIN and a new user PIN (each required, not asked, where needed).
 * 7. For a new seed: read the required passphrase, make the 24-word mnemonic, derive the Ethereum and Bitcoin keys
 *    (sealed in memory), and show the words until the user types `done`, then clear the screen and the scrollback.
 *    For a restore: read the 24 words (masked, checksum checked) and then the passphrase, and derive both keys. For the
 *    YubiKey: confirm once more that the keys have no backup.
 * 8. Write the card: PINs and KDF, both keys as one step (imported, or generated on the card; signals held back, up
 *    to 3 tries), their fingerprints and times, settings.
 * 9. Check both keys read back from the card (a mismatch is fatal: no address), read back the chosen settings, and
 *    close the session with a card reset.
 * 10. Zero every PIN and passphrase buffer and destroy the sealed keys, on every path that returns or throws (a signal
 *     exit skips this).
 *
 * Nothing is written to the card before step 8, so a refusal or Ctrl+C until then leaves it as it was.
 *
 * @param {InteractivePhase} phase - The raw terminal and the installed signal handlers.
 * @param {SetupModuleDependencies} deps - The streams, the YubiKey module, the configuration, the random source and
 * the clock.
 *
 * @returns {Promise<SetupResult>} How the run ended once the keys are on the card and checked.
 * @throws {Error} If the configuration is invalid, no key is chosen, the card is refused, or any prompt or card command fails.
 */
export async function setUpYubiKey(phase: InteractivePhase, deps: SetupModuleDependencies): Promise<SetupResult> {
  const { terminal, signalHandlers } = phase;
  const io = { terminal, stderr: deps.stderr };

  const network = await readNetwork(deps);
  const keys = await deps.yubiKey.discoverSetupCandidates();
  const yubiKey = await deps.yubiKey.select(keys, undefined, io);

  const holdsConfigKey = await isConfigCard(yubiKey, deps);
  const access = { allowlist: SETUP_COMMANDS, guard: signalHandlers.guardSession };
  const context = {
    random: deps.random,
    now: deps.now,
    io,
    yubiKey,
    deferWhile: signalHandlers.deferWhile,
    network,
    holdsConfigKey,
  };
  return await deps.yubiKey.withSession(yubiKey, access, (transmit) => setUpInSession(transmit, context));
}
