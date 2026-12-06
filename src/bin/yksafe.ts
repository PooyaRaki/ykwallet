// Entry point of the yksafe command: wires the process streams, signals, PC/SC worker, random source and clock into
// the router and its two commands.
import process from 'node:process';
import { randomBytes } from 'node:crypto';
import { runCli } from '#src/bin/cli-router.ts';
import { BIN_MESSAGES } from '#src/bin/bin.messages.ts';
import { packageVersionSchema } from '#src/bin/bin.schemas.ts';
import packageJson from '../../package.json' with { type: 'json' };
import { SIGN_MESSAGES } from '#src/features/sign/sign.messages.ts';
import { runSignCommand } from '#src/features/sign/sign-command.ts';
import { SETUP_MESSAGES } from '#src/features/setup/setup.messages.ts';
import { runSetupCommand } from '#src/features/setup/setup-command.ts';
import { createProcessSignals } from '#src/terminal/process-signals.ts';
import { createFfiPcscContext } from '#src/device/pcsc/ffi-pcsc-factory.ts';

process.exitCode = await runCli({
  args: process.argv.slice(2),
  version: packageVersionSchema.parse(packageJson),
  stdout: process.stdout,
  stderr: process.stderr,
  commands: [
    {
      name: 'setup',
      summary: BIN_MESSAGES.setupSummary,
      help: SETUP_MESSAGES.help,
      run: (args: readonly string[]): Promise<number> =>
        runSetupCommand({
          args,
          terminal: process.stdin,
          stdout: process.stdout,
          stderr: process.stderr,
          signals: createProcessSignals(),
          createPcscContext: createFfiPcscContext,
          random: randomBytes,
          now: Date.now,
        }),
    },
    {
      name: 'sign',
      summary: BIN_MESSAGES.signSummary,
      help: SIGN_MESSAGES.help,
      run: (args: readonly string[]): Promise<number> =>
        runSignCommand({
          args,
          terminal: process.stdin,
          stdout: process.stdout,
          stderr: process.stderr,
          signals: createProcessSignals(),
          createPcscContext: createFfiPcscContext,
        }),
    },
  ],
});
