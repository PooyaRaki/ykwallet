// The `yksafe setup` command. Read `runSetupCommand` (at the bottom) first: it lists the whole flow, step by step.
import type { Hex } from 'viem';
import { publicKeyToAddress } from 'viem/accounts';
import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { RawTerminal } from '#src/terminal/raw-terminal.ts';
import { deriveSigningKey } from '#src/features/setup/seed.ts';
import { showSeed } from '#src/features/setup/seed-display.ts';
import { EXIT_CODE } from '#src/terminal/terminal.constants.ts';
import { checkSetup } from '#src/features/setup/setup-check.ts';
import { reportFailure } from '#src/terminal/report-failure.ts';
import { writeSetup } from '#src/features/setup/card-writer.ts';
import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import { createMnemonic } from '#src/features/setup/mnemonic.ts';
import { drawBox, sectionHeading } from '#src/terminal/layout.ts';
import { askSettings } from '#src/features/setup/setup-choices.ts';
import { readSeedPhrase } from '#src/features/setup/seed-entry.ts';
import { withYubiKeySession } from '#src/device/yubikey-session.ts';
import { resetOpenPgpCard } from '#src/features/setup/card-reset.ts';
import { SETUP_COMMANDS } from '#src/protocol/apdu/apdu.constants.ts';
import { installSignalHandlers } from '#src/terminal/signal-guard.ts';
import { selectYubiKey } from '#src/features/common/key-selection.ts';
import { showWipeWarning } from '#src/features/setup/wipe-warning.ts';
import { SETUP_MESSAGES } from '#src/features/setup/setup.messages.ts';
import type { InteractivePhase } from '#src/terminal/terminal.types.ts';
import { readCheckedAdminPin } from '#src/features/setup/admin-pin-entry.ts';
import { CARD_RESET_MESSAGES } from '#src/features/setup/card-reset.messages.ts';
import { askKeyOrigin, confirmNoBackup } from '#src/features/setup/key-origin.ts';
import { readPinPlan, askPassphrase } from '#src/features/setup/setup-secrets.ts';
import { formatVersion, isVersionOlderThan } from '#src/shared/version/version.ts';
import { confirmWipe, confirmOverwrite } from '#src/features/setup/setup-confirm.ts';
import { MIN_SAFE_FIRMWARE, DEFAULT_READER_TIMING } from '#src/device/yubikey.constants.ts';
import { readSlotIdentity, discoverSetupCandidates } from '#src/device/yubikey-discovery.ts';
import type { CardInfo, SlotIdentity, SelectableYubiKey } from '#src/device/yubikey.types.ts';
import { KEY_ONLY_CHECK, MILLISECONDS_PER_SECOND } from '#src/features/setup/setup.constants.ts';
import type {
  PinPlan,
  KeyOrigin,
  KeySource,
  DerivedKey,
  WriteHooks,
  SetupResult,
  SetupChoices,
  SetupDependencies,
  SetupSessionContext,
} from '#src/features/setup/setup.types.ts';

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
  if (isVersionOlderThan(info.firmwareVersion, MIN_SAFE_FIRMWARE)) {
    throw new Error(SETUP_MESSAGES.oldFirmware(formatVersion(info.firmwareVersion), formatVersion(MIN_SAFE_FIRMWARE)));
  }
}

/**
 * Wipes the card's OpenPGP app, with signals held back so it cannot stop half way, then ends the run: setup stops and
 * the user runs it again on the blank card.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card in the session.
 * @param {SetupSessionContext} context - Random source, terminal and signal deferral.
 *
 * @returns {Promise<never>} Never: it always throws.
 * @throws {Error} `CARD_RESET_MESSAGES.cardReset` once the card is wiped, or why the reset failed.
 */
async function wipeCard(transmit: Transmit, context: SetupSessionContext): Promise<never> {
  context.io.stderr.write(`  ${EMOJI.step} ${CARD_RESET_MESSAGES.resetProgress}\n`);
  await context.deferWhile(() => resetOpenPgpCard(transmit, context.random));
  throw new Error(CARD_RESET_MESSAGES.cardReset);
}

/**
 * Shows the blocked-PIN warning and wipes the card only if the user answers `y`.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card in the session.
 * @param {Hex | undefined} address - Address of the key in the signature slot, or `undefined` for an empty slot.
 * @param {SetupSessionContext} context - Random source, terminal and signal deferral.
 *
 * @returns {Promise<never>} Never: it always throws.
 * @throws {Error} `SETUP_MESSAGES.aborted` on any answer but `y`, else as {@link wipeCard}.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function offerWipe(transmit: Transmit, address: Hex | undefined, context: SetupSessionContext): Promise<never> {
  showWipeWarning('blocked', address, context.io);
  if (!(await confirmWipe(context.io))) {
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
 * Reads the passphrase, makes the 24-word mnemonic, derives the key from it (sealed in memory) and shows the words
 * until the user has them on paper. The passphrase buffer and the word indices are zeroed on every path; the words
 * never exist as a string.
 *
 * @param {SetupSessionContext} context - Random source and terminal.
 *
 * @returns {Promise<DerivedKey>} The derived key; the caller destroys it.
 * @throws {Error} If a prompt is refused or cancelled; the derived key is then already destroyed.
 */
async function prepareSeedKey(context: SetupSessionContext): Promise<DerivedKey> {
  const { io, random } = context;
  let passphrase: Buffer | undefined;
  let words: Uint16Array | undefined;
  let derived: DerivedKey | undefined;
  try {
    passphrase = await askPassphrase('seed', io);
    words = createMnemonic(random);
    derived = deriveSigningKey(words, passphrase, random);
    passphrase?.fill(0);
    await showSeed(words, io);
    return derived;
  } catch (error) {
    derived?.key.destroy();
    throw error;
  } finally {
    passphrase?.fill(0);
    words?.fill(0);
  }
}

/**
 * Reads the 24 words of an existing seed phrase, then its passphrase, and derives the key from them (sealed in
 * memory). The words come first, so a phrase with a wrong checksum stops setup before the passphrase is typed. The
 * passphrase buffer and the word indices are zeroed on every path; the words never exist as a string.
 *
 * @param {SetupSessionContext} context - Random source and terminal.
 *
 * @returns {Promise<DerivedKey>} The restored key; the caller destroys it.
 * @throws {Error} If the phrase is invalid, or a prompt is refused or cancelled; nothing is derived then.
 */
async function prepareRestoredKey(context: SetupSessionContext): Promise<DerivedKey> {
  const { io, random } = context;
  let words: Uint16Array | undefined;
  let passphrase: Buffer | undefined;
  try {
    words = await readSeedPhrase(io);
    passphrase = await askPassphrase('restore', io);
    return deriveSigningKey(words, passphrase, random);
  } finally {
    words?.fill(0);
    passphrase?.fill(0);
  }
}

/**
 * Step 8 of {@link runSetupCommand}: a new seed-backed key and its paper backup, a key restored from its seed phrase,
 * or the confirmation that a key generated on the card has no backup. Nothing is written to the card here.
 *
 * @param {KeyOrigin} origin - Where the user chose to make the key.
 * @param {SetupSessionContext} context - Random source and terminal.
 *
 * @returns {Promise<KeySource>} The key to put on the card; a `seed` key must be destroyed by the caller.
 * @throws {Error} If a prompt is refused or cancelled.
 */
async function prepareKey(origin: KeyOrigin, context: SetupSessionContext): Promise<KeySource> {
  if (origin === 'card') {
    await confirmNoBackup(context.io);
    return { origin: 'card' };
  }
  if (origin === 'restore') {
    return { origin, key: await prepareRestoredKey(context) };
  }
  return { origin, key: await prepareSeedKey(context) };
}

/**
 * Steps 7 to 10 of {@link runSetupCommand}: the PINs, the key (a seed and its backup, or the no-backup confirmation),
 * the write and the check. Every PIN and passphrase buffer is zeroed and a sealed key destroyed when this returns or
 * throws.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card in the session.
 * @param {SetupSessionContext} context - Random source, clock, terminal and signal handlers.
 * @param {SlotIdentity} slot - What the card reported at the start of the session, and the key in its slot.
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
  slot: SlotIdentity,
  choices: SetupChoices,
): Promise<SetupResult> {
  const { origin, settings } = choices;
  const { info } = slot;
  const entry = await readCheckedAdminPin(transmit, info, slot.address, context.io);
  if (entry.kind === 'blocked') {
    return entry.warned ? await wipeCard(transmit, context) : await offerWipe(transmit, slot.address, context);
  }
  const pins = await readPinPlan(entry.adminPin, settings, context.io);
  let keySource: KeySource | undefined;
  try {
    keySource = await prepareKey(origin, context);
    const createdAt = Math.floor(context.now() / MILLISECONDS_PER_SECOND);
    const plan = { settings, pins, kdf: info.kdf, keySource, createdAt, random: context.random };
    context.io.stderr.write(
      sectionHeading(`${EMOJI.write} ${SETUP_MESSAGES.writeTitle}`, painterFor(context.io.stderr)),
    );
    const { publicKey, failedStep } = await writeSetup(transmit, plan, writeHooks(context));
    const address = publicKeyToAddress(bufferToHex(publicKey));
    const check = await checkSetup(transmit, address, failedStep === undefined ? settings : KEY_ONLY_CHECK, origin);
    return { address, failedStep, origin, ...check };
  } finally {
    zeroPins(pins);
    if (keySource !== undefined && keySource.origin !== 'card') {
      keySource.key.key.destroy();
    }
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
  const slot = await readSlotIdentity(transmit);
  assertCardCanBeSetUp(context.yubiKey, slot.info);
  if (slot.info.adminPinTriesLeft === 0) {
    return await offerWipe(transmit, slot.address, context);
  }
  if (slot.address !== undefined) {
    await confirmOverwrite(slot.address, io);
  }
  const origin = await askKeyOrigin(io);
  const settings = await askSettings(slot.info, io);
  return await createAndWriteKey(transmit, context, slot, { origin, settings });
}

/**
 * Steps 2 to 10 of {@link runSetupCommand}, with the terminal in raw mode.
 *
 * @param {SetupDependencies} deps - PC/SC, streams, signals, timing, random source and clock.
 * @param {InteractivePhase} phase - The raw terminal and the installed signal handlers.
 *
 * @returns {Promise<SetupResult>} How the run ended once the key is on the card and checked.
 * @throws {Error} If no key is chosen, the card is refused, or any prompt or card command fails.
 */
async function setUpInteractively(deps: SetupDependencies, phase: InteractivePhase): Promise<SetupResult> {
  const { terminal, signalHandlers } = phase;
  const io = { terminal, stderr: deps.stderr };
  const timing = deps.timing ?? DEFAULT_READER_TIMING;

  const keys = await discoverSetupCandidates(deps.createPcscContext, timing);
  const yubiKey = await selectYubiKey(keys, undefined, io);

  const session = {
    createContext: deps.createPcscContext,
    readerName: yubiKey.readerName,
    timing,
    allowlist: SETUP_COMMANDS,
    guard: signalHandlers.guardSession,
  };
  const context = { random: deps.random, now: deps.now, io, yubiKey, deferWhile: signalHandlers.deferWhile };
  return await withYubiKeySession(session, (connection) => setUpInSession(connection.transmit, context));
}

/**
 * Describes what went wrong after the key reached the card: a write that failed, or a chosen setting that reads back
 * off.
 *
 * @param {SetupResult} result - How the run ended.
 *
 * @returns {string | undefined} The message, with what to do about it, or `undefined` when nothing went wrong.
 */
function problemAfterKey(result: SetupResult): string | undefined {
  if (result.failedStep !== undefined) {
    return SETUP_MESSAGES.stoppedAfterKey(
      SETUP_MESSAGES.writeStep[result.failedStep].name,
      SETUP_MESSAGES.failedStepAdvice[result.failedStep],
    );
  }
  if (result.settingOff !== undefined) {
    return SETUP_MESSAGES.settingNotOn(result.settingOff);
  }
  return undefined;
}

/**
 * Prints the address in a box on stderr and bare on stdout, then on stderr the Safe owner note (only when nothing went wrong) and the policy items
 * the card still misses.
 *
 * @param {SetupResult} result - How the run ended.
 * @param {SetupDependencies} deps - Provides stdout and stderr.
 *
 * @throws {Error} Naming the failed step or the setting that reads back off, if there is one.
 */
function reportResult(result: SetupResult, deps: SetupDependencies): void {
  const paint = painterFor(deps.stderr);
  const lines = ['', `  ${paint(result.address, 'value')}  `, ''];
  deps.stderr.write(
    `\n${drawBox(lines, { title: `${EMOJI.party} ${SETUP_MESSAGES.addressTitle}`, role: 'success' }, paint)}`,
  );
  deps.stdout.write(`${result.address}\n`);
  const problem = problemAfterKey(result);
  if (problem === undefined) {
    deps.stderr.write(`${paint(`${EMOJI.safe} ${SETUP_MESSAGES.safeOwnerNote[result.origin]}`, 'success')}\n`);
  }
  for (const gap of result.policyGaps) {
    deps.stderr.write(`${paint(`${EMOJI.alert} ${SETUP_MESSAGES.policyReminder(gap)}`, 'warning')}\n`);
  }
  if (problem !== undefined) {
    throw new Error(problem);
  }
}

/**
 * The `yksafe setup` command. The flow:
 *
 * 1. Refuse any argument, put the terminal in raw mode (fails at once without a TTY) and install the signal handlers.
 * 2. Discover the connected YubiKeys, read-only (an empty signature slot is a valid choice), and let the user pick one.
 * 3. Open one exclusive session to it (setup allowlist), check it is still the same card, and refuse firmware older
 *    than 5.7.0 or a blocked admin PIN.
 * 4. If the slot holds a key, show its address and require the user to type `overwrite`.
 * 5. Ask where the key comes from: on this computer from a new seed (`1`, it can be backed up), on the YubiKey (`2`,
 *    it cannot), or restored from an existing seed phrase (`3`). There is no default.
 * 6. Offer each setting that is not on yet (PIN valid for one signature; the KDF and touch `fixed` are set without asking); nothing is written yet.
 * 7. Read the admin PIN, then offer a new admin PIN and a new user PIN (each required, not asked, where needed).
 * 8. For a new seed: read the required passphrase, make the 24-word mnemonic, derive the key (sealed in memory), and
 *    show the words until the user types `done`, then clear the screen and the scrollback. For a restore: read the 24
 *    words (hidden, checksum checked) and then the passphrase, and derive the key. For the YubiKey: confirm once more
 *    that the key has no backup.
 * 9. Write the card: PINs and KDF, the key (imported, or generated on the card; signals held back, up to 3 tries),
 *    its fingerprint and time, settings.
 * 10. Check the key read back from the card (a mismatch is fatal: no address), read back the chosen settings, and close
 *     the session with a card reset.
 * 11. Print the address to stdout, and on stderr the Safe owner note and any `yksafe sign` policy item still off. If a
 *     write after the key step failed, or a chosen setting reads back off, an `Error:` line names it instead of the
 *     note, and the exit code is 1.
 * 12. Zero every PIN and passphrase buffer and destroy a sealed key, on every path that returns or throws (a signal
 *     exit skips this).
 *
 * Nothing is written to the card before step 9, so a refusal or Ctrl+C until then leaves it as it was. SIGINT,
 * SIGTERM and SIGHUP restore the terminal and exit 130, 143 and 129 (inside the card session they reset the card
 * first). Prompts, progress and errors go to stderr; an error is one `Error: …` line.
 *
 * @param {SetupDependencies} deps - PC/SC, arguments, streams, signals, timing, random source and clock.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runSetupCommand(deps: SetupDependencies): Promise<number> {
  try {
    if (deps.args.length > 0) {
      throw new Error(SETUP_MESSAGES.usage);
    }
    if (deps.stderr.isTTY !== true) {
      throw new Error(SETUP_MESSAGES.stderrRedirected);
    }
    const terminal = RawTerminal.open(deps.terminal, { onInterrupt: () => deps.signals.raise('SIGINT') });
    const signalHandlers = installSignalHandlers(deps.signals, () => terminal.close());
    try {
      reportResult(await setUpInteractively(deps, { terminal, signalHandlers }), deps);
      return EXIT_CODE.SUCCESS;
    } finally {
      signalHandlers.remove();
      terminal.close();
    }
  } catch (error) {
    return reportFailure(error, deps.stderr);
  }
}
