// Entry point: wires the process streams, signals and PC/SC binding into runSignCommand.
import process from 'node:process';
import pcsclite from '@pokusew/pcsclite';
import { runSignCommand } from '#src/features/sign/sign-command.ts';
import { createProcessSignals } from '#src/terminal/process-signals.ts';

process.exitCode = await runSignCommand({
  args: process.argv.slice(2),
  terminal: process.stdin,
  stdout: process.stdout,
  stderr: process.stderr,
  signals: createProcessSignals(),
  createPcscContext: pcsclite,
});
