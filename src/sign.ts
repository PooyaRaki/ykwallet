// Signs a Safe safeTxHash with a YubiKey (OpenPGP signature slot) and prints the signature on stdout.
//
//   bun install
//   bun sign 0x<safeTxHash> [--signer 0x<address>] [--i-accept-insecure-card]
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
