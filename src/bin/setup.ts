// Entry point: wires the process streams, signals, PC/SC worker, random source and clock into runSetupCommand.
import process from 'node:process';
import { randomBytes } from 'node:crypto';
import { runSetupCommand } from '#src/features/setup/setup-command.ts';
import { createProcessSignals } from '#src/terminal/process-signals.ts';
import { createFfiPcscContext } from '#src/device/pcsc/ffi-pcsc-factory.ts';

process.exitCode = await runSetupCommand({
  args: process.argv.slice(2),
  terminal: process.stdin,
  stdout: process.stdout,
  stderr: process.stderr,
  signals: createProcessSignals(),
  createPcscContext: createFfiPcscContext,
  random: randomBytes,
  now: Date.now,
});
