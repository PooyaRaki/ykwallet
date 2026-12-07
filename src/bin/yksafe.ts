// Entry point of the yksafe command: refuses a Node.js older than `engines.node` first, then wires the process streams,
// signals, PC/SC worker, random source and clock into the router and its commands.
import process from 'node:process';
import { randomBytes } from 'node:crypto';
import { runCli } from '#src/bin/cli-router.ts';
import { BIN_MESSAGES } from '#src/bin/bin.messages.ts';
import type { NodeVersions } from '#src/bin/bin.types.ts';
import { refuseUnsupportedNode } from '#src/bin/node-support.ts';
import packageJson from '../../package.json' with { type: 'json' };
import { SIGN_MESSAGES } from '#src/features/sign/sign.messages.ts';
import { runSignCommand } from '#src/features/sign/sign-command.ts';
import { SETUP_MESSAGES } from '#src/features/setup/setup.messages.ts';
import { runSetupCommand } from '#src/features/setup/setup-command.ts';
import { versionSchema } from '#src/shared/version/version.schemas.ts';
import { createProcessSignals } from '#src/terminal/process-signals.ts';
import { createFfiPcscContext } from '#src/device/pcsc/ffi-pcsc-factory.ts';
import { ADDRESS_MESSAGES } from '#src/features/address/address.messages.ts';
import { runAddressCommand } from '#src/features/address/address-command.ts';
import { minimumNodeSchema, packageVersionSchema } from '#src/bin/bin.schemas.ts';

// First of all: on a Node.js older than `engines.node`, stop with one error line, whatever the arguments.
const nodeVersions: NodeVersions = {
  current: versionSchema.parse(process.versions.node),
  minimum: minimumNodeSchema.parse(packageJson),
};

process.exitCode =
  refuseUnsupportedNode(nodeVersions, process.stderr) ??
  (await runCli({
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
      {
        name: 'address',
        summary: BIN_MESSAGES.addressSummary,
        help: ADDRESS_MESSAGES.help,
        run: (args: readonly string[]): Promise<number> =>
          runAddressCommand({
            args,
            terminal: process.stdin,
            stdout: process.stdout,
            stderr: process.stderr,
            signals: createProcessSignals(),
            createPcscContext: createFfiPcscContext,
            random: randomBytes,
          }),
      },
    ],
  }));
