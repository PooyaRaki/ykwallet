// Entry point: wires the process streams, signals and PC/SC binding into runSignCommand.
import process from 'node:process';
import pcsclite from '@pokusew/pcsclite';
import { createProcessSignals } from '#src/cli/process-signals.ts';
import { runSignCommand } from '#src/cli/sign-command.ts';

process.exitCode = await runSignCommand({
  args: process.argv.slice(2),
  terminal: process.stdin,
  stdout: process.stdout,
  stderr: process.stderr,
  signals: createProcessSignals(),
  createPcscContext: pcsclite,
});
