// The flow of `yksafe sign`, from the transaction JSON to the signature. It knows nothing of arguments or stdout.
import type { Hex } from 'viem';
import { drawBox } from '#src/core/terminal/layout.ts';
import { painterFor } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import { SIGN_MESSAGES } from '#src/modules/sign/sign.messages.ts';
import { isVersionOlderThan } from '#src/shared/version/version.ts';
import { MIN_SAFE_FIRMWARE } from '#src/core/card/card.constants.ts';
import type { AvailableYubiKey } from '#src/core/yubikey/yubikey.types.ts';
import type { SigningRequest } from '#src/modules/sign/safe/safe.types.ts';
import { parseSigningRequest } from '#src/modules/sign/safe/safe-transaction.ts';
import type { CliArguments, SignModuleDependencies } from '#src/modules/sign/sign.types.ts';
import type { PromptIo, TextOutput, InteractivePhase } from '#src/core/terminal/terminal.types.ts';
import { describeTransaction, renderTransactionReport } from '#src/modules/sign/safe/transaction-display.ts';

/**
 * Prints a loud warning box when the chosen key has firmware older than 5.7.0 (EUCLEAK). Such a key is only offered
 * when `--i-accept-old-firmware` was given: the card policy refuses it at discovery otherwise.
 *
 * @param {AvailableYubiKey} key - The chosen key.
 * @param {TextOutput} stderr - Where the warning is printed.
 */
function warnAboutOldFirmware(key: AvailableYubiKey, stderr: TextOutput): void {
  if (!isVersionOlderThan(key.firmwareVersion, MIN_SAFE_FIRMWARE)) {
    return;
  }
  stderr.write(
    drawBox(
      [SIGN_MESSAGES.oldFirmwareWarning],
      { title: `${EMOJI.alert} ${SIGN_MESSAGES.warningTitle}`, role: 'danger' },
      painterFor(stderr),
    ),
  );
}

/**
 * Shows what is about to be signed — the decoded transaction, the locally computed safeTxHash, the
 * signer and the warnings — and requires the user to type exactly `sign`, before any PIN prompt.
 *
 * @param {SigningRequest} request - The validated transaction and its locally computed hash.
 * @param {AvailableYubiKey} key - The selected signing key; its address is shown as the signer.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} "Signing aborted by user" on any other prefix of `sign`, and "Invalid Confirmation" on anything else.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function confirmSigningRequest(
  request: SigningRequest,
  key: AvailableYubiKey,
  io: PromptIo,
): Promise<void> {
  io.stderr.write(renderTransactionReport(describeTransaction(request, key.address), painterFor(io.stderr)));
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: SIGN_MESSAGES.confirmPrompt,
    label: SIGN_MESSAGES.confirmLabel,
    validAnswers: [SIGN_MESSAGES.confirmAnswer],
  });
  if (answer !== SIGN_MESSAGES.confirmAnswer) {
    throw new Error(SIGN_MESSAGES.signingAborted);
  }
}

/**
 * Signs a Safe transaction with a YubiKey, with the terminal already in raw mode. The flow:
 *
 * 1. Validate the Safe transaction JSON and compute its safeTxHash locally. No card has been touched yet.
 * 2. Discover the connected YubiKeys, read-only, and apply the card policy to each: a card that breaks it (a blocked
 *    PIN included) is listed as unavailable; old firmware passes only with `--i-accept-old-firmware`.
 * 3. Pick one: the `--signer` match, or the user's choice; warn loudly if it has old firmware.
 * 4. Open one exclusive session to it and check it is still the same key.
 * 5. Show the decoded transaction and require the user to type `sign`.
 * 6. Show the PIN tries left, read the PIN and verify it.
 * 7. Sign the locally computed hash (the card waits for a touch), and close the session with a card reset.
 *
 * @param {CliArguments} args - The parsed command-line arguments.
 * @param {InteractivePhase} phase - The raw terminal and the installed signal handlers.
 * @param {SignModuleDependencies} deps - The streams and the YubiKey module.
 *
 * @returns {Promise<Hex>} The 65-byte Safe signature.
 * @throws {Error} If the transaction is invalid, no key is chosen, the card changed, or signing fails.
 */
export async function signTransaction(
  args: CliArguments,
  phase: InteractivePhase,
  deps: SignModuleDependencies,
): Promise<Hex> {
  const { yubiKey } = deps;
  const io = { terminal: phase.terminal, stderr: deps.stderr };

  const request = parseSigningRequest(args.transactionJson);
  const keys = await yubiKey.discoverCompliant(args.acceptOldFirmware ? 'accept' : 'overridable');
  const key = await yubiKey.select(keys, args.signer, io);
  warnAboutOldFirmware(key, deps.stderr);

  const access = { allowlist: SIGN_COMMANDS, guard: phase.signalHandlers.guardSession };
  return await yubiKey.withVerifiedSession(key, access, async (transmit, identity) => {
    await confirmSigningRequest(request, key, io);
    return await yubiKey.signWithPin({ transmit, identity, hash: request.hash, io });
  });
}
