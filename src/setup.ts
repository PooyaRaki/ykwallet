// Entry point: wires the process streams, signals, PC/SC binding, random source and clock into runSetupCommand.
import { randomBytes } from 'node:crypto';
import process from 'node:process';
import pcsclite from '@pokusew/pcsclite';
import { createProcessSignals } from '#src/cli/process-signals.ts';
import { runSetupCommand } from '#src/cli/setup-command.ts';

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
