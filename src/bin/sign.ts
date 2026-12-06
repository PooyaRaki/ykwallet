// Entry point: wires the process streams, signals and PC/SC worker into runSignCommand.
import process from 'node:process';
import { runSignCommand } from '#src/features/sign/sign-command.ts';
import { createProcessSignals } from '#src/terminal/process-signals.ts';
import { createFfiPcscContext } from '#src/device/pcsc/ffi-pcsc-factory.ts';

process.exitCode = await runSignCommand({
  args: process.argv.slice(2),
  terminal: process.stdin,
  stdout: process.stdout,
  stderr: process.stderr,
  signals: createProcessSignals(),
  createPcscContext: createFfiPcscContext,
});
