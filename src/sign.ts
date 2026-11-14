// Signs a Safe safeTxHash with the YubiKey (OpenPGP signature slot) and prints the signature.
//
//   bun install
//   bun sign 0x<safeTxHash>
//
// Output: 65-byte signature (r‖s‖v, v = 27/28) that Safe accepts for this owner.
import process from 'node:process';
import { askHidden } from './cli/hidden-prompt.ts';
import { signSafeTxHash } from './safe/safe-signer.ts';
import { connectYubiKey } from './yubikey/yubikey.connection.ts';
import { parsePin, parseSafeTxHashArgument } from './cli/arguments.ts';
import { printUsage, printSignature, consoleSigningObserver } from './cli/console-output.ts';

/**
 * CLI entry point: reads the hash, asks for the PIN, signs on the YubiKey and prints the result.
 */
async function main(): Promise<void> {
  const hash = parseSafeTxHashArgument(process.argv);
  if (hash === undefined) {
    printUsage();
    process.exitCode = 1;
    return;
  }

  const pin = parsePin(await askHidden('YubiKey user PIN: '));
  const connection = await connectYubiKey();
  try {
    const { signature } = await signSafeTxHash({
      transmit: connection.transmit,
      hash,
      pin,
      observer: consoleSigningObserver,
    });
    printSignature(signature);
  } finally {
    connection.close();
  }
}

await main();
