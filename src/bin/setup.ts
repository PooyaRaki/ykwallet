// Entry point: wires the process streams, signals, PC/SC binding, random source and clock into runSetupCommand.
import process from 'node:process';
import pcsclite from '@pokusew/pcsclite';
import { randomBytes } from 'node:crypto';
import { runSetupCommand } from '#src/features/setup/setup-command.ts';
import { createProcessSignals } from '#src/terminal/process-signals.ts';

process.exitCode = await runSetupCommand({
  args: process.argv.slice(2),
  terminal: process.stdin,
  stdout: process.stdout,
  stderr: process.stderr,
  signals: createProcessSignals(),
  createPcscContext: pcsclite,
  random: randomBytes,
  now: Date.now,
});
