// Entry point: wires the process streams, signals and PC/SC binding into runSignCommand.
import process from 'node:process';
import pcsclite from '@pokusew/pcsclite';
import { runSignCommand } from '#src/cli/sign-command.ts';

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
