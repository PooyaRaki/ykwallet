// The flow of `yksafe sign`, from the transaction JSON to the signature. It knows nothing of arguments or stdout.
import type { Hex } from 'viem';
import { SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { confirmSigningRequest } from '#src/modules/sign/confirm.ts';
import type { InteractivePhase } from '#src/core/terminal/terminal.types.ts';
import { parseSigningRequest } from '#src/modules/sign/safe/safe-transaction.ts';
import { warnAboutOldFirmware } from '#src/modules/sign/old-firmware-warning.ts';
import type { CliArguments, SignModuleDependencies } from '#src/modules/sign/sign.types.ts';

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
