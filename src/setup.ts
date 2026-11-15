// Entry point: wires the process streams, signals, PC/SC binding, random source and clock into runSetupCommand.
import { randomBytes } from 'node:crypto';
import process from 'node:process';
import pcsclite from '@pokusew/pcsclite';
import { runSetupCommand } from '#src/cli/setup-command.ts';

process.exitCode = await runSetupCommand({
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
  random: randomBytes,
  now: Date.now,
});
