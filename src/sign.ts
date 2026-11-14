// Verifies a Safe transaction offline and signs its locally computed safeTxHash with a YubiKey (OpenPGP signature
// slot), printing the signature on stdout. Raw hashes are never signed blindly.
//
//   bun install
//   bun sign <safe-tx.json> [--signer 0x<address>] [--i-accept-insecure-card]
//
// safe-tx.json holds safeAddress, chainId, safeVersion (1.3.0, 1.4.1 or 1.5.0), to, value, data, operation, safeTxGas,
// baseGas, gasPrice, gasToken, refundReceiver, nonce (numbers as decimal strings) and optionally safeTxHash.
//
// Output: 65-byte signature (r‖s‖v, v = 27/28) that Safe accepts for the chosen owner.
//
// Entry point only: it wires the real process streams and the real PC/SC binding into `runSignCommand`. Tests never
// import this file (it loads the native pcsclite module), so it is exempt from the coverage requirement.
import process from 'node:process';
import pcsclite from '@pokusew/pcsclite';
import { runSignCommand } from './cli/sign-command.ts';

process.exitCode = await runSignCommand({
  args: process.argv.slice(2),
  terminal: process.stdin,
  stdout: process.stdout,
  stderr: process.stderr,
  signals: {
    on: (signal, listener) => process.on(signal, listener),
    removeListener: (signal, listener) => process.removeListener(signal, listener),
    exit: (code) => process.exit(code),
    raise: (signal) => process.kill(process.pid, signal),
  },
  createPcscContext: pcsclite,
});
