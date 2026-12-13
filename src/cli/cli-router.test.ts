import { faker } from '@faker-js/faker';
import { runCli } from '#src/cli/cli-router.ts';
import { fakeAddress } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { CLI_MESSAGES } from '#src/cli/cli.messages.ts';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import type { CliCommand, CommandName } from '#src/core/terminal/terminal.types.ts';

/** What one router run did: its exit code, what it wrote, and the arguments of each command run. */
interface CliOutcome {
  /** The exit code the router returned. */
  readonly code: number;
  /** Everything written to stdout. */
  readonly stdout: string;
  /** Everything written to stderr. */
  readonly stderr: string;
  /** The arguments of each run of `setup`, in order. */
  readonly setupRuns: (readonly string[])[];
  /** The arguments of each run of `sign`, in order. */
  readonly signRuns: (readonly string[])[];
}

/** The router run, the inputs it was given, and what it did. */
interface CliRun {
  /** What the run did. */
  readonly outcome: CliOutcome;
  /** The commands it was given. */
  readonly commands: readonly CliCommand[];
  /** The version it was given. */
  readonly version: string;
}

/**
 * Builds a fake command that records each run's arguments and resolves a fixed exit code.
 *
 * @param {CommandName} name - The command name.
 * @param {number} exitCode - What every run resolves.
 * @param {(readonly string[])[]} runs - Gets the arguments of each run.
 *
 * @returns {CliCommand} The command, with random summary and help.
 */
function recordingCommand(name: CommandName, exitCode: number, runs: (readonly string[])[]): CliCommand {
  return {
    name,
    summary: faker.lorem.sentence(),
    help: faker.lorem.paragraph(),
    run: (args: readonly string[]): Promise<number> => {
      runs.push(args);
      return Promise.resolve(exitCode);
    },
  };
}

/**
 * Runs the router on fake commands and outputs.
 *
 * @param {readonly string[]} args - The command-line arguments, after the script name.
 * @param {number} [exitCode] - What the commands resolve; a random code when left out.
 *
 * @returns {Promise<CliRun>} What the run did, with the commands and the version it was given.
 */
async function runWith(args: readonly string[], exitCode?: number): Promise<CliRun> {
  const stdout = new FakeOutput();
  const stderr = new FakeOutput();
  const setupRuns: (readonly string[])[] = [];
  const signRuns: (readonly string[])[] = [];
  const code = exitCode ?? faker.number.int({ min: 0, max: 255 });
  const commands = [recordingCommand('setup', code, setupRuns), recordingCommand('sign', code, signRuns)];
  const version = faker.system.semver();
  const result = await runCli({ args, version, stdout, stderr, commands });
  return {
    outcome: { code: result, stdout: stdout.text, stderr: stderr.text, setupRuns, signRuns },
    commands,
    version,
  };
}

/**
 * The outcome of a run that printed to stdout and ran no command.
 *
 * @param {string} text - The text printed, without its newline.
 *
 * @returns {CliOutcome} Exit code 0, the text on stdout, nothing else.
 */
function printed(text: string): CliOutcome {
  return { code: 0, stdout: `${text}\n`, stderr: '', setupRuns: [], signRuns: [] };
}

/**
 * The outcome of a run that refused its command name.
 *
 * @param {string} name - The name the error quotes.
 *
 * @returns {CliOutcome} Exit code 1, the `Error:` line on stderr, nothing else.
 */
function refused(name: string): CliOutcome {
  return { code: 1, stdout: '', stderr: errorLine(CLI_MESSAGES.unknownCommand(name)), setupRuns: [], signRuns: [] };
}

/**
 * The help a run was given for one command.
 *
 * @param {CliRun} run - A router run.
 * @param {CommandName} name - The command name.
 *
 * @returns {string} That command's help.
 */
function helpOf(run: CliRun, name: CommandName): string {
  return run.commands.find((command) => command.name === name)?.help ?? '';
}

/**
 * A name that is no command: a random word with a letter no command name ends with.
 *
 * @returns {string} The name.
 */
function unknownName(): string {
  return `${faker.lorem.word()}x`;
}

describe('runCli help and version', () => {
  it.each([[[]], [['help']], [['-h']], [['--help']], [['help', '-h']], [['help', '--help']]])(
    'prints the overview with no arguments, help, -h and --help, alone or after help (%j)',
    async (args) => {
      const run = await runWith(args);
      expect(run.outcome).toEqual(printed(CLI_MESSAGES.overview(run.commands)));
    },
  );

  it('ends the overview with the line that it is not affiliated with Yubico or Safe', async () => {
    const run = await runWith(['--help']);
    expect(run.outcome.stdout).toEndWith(
      '\n\nNot affiliated with or endorsed by Yubico or Safe Ecosystem Foundation.\n',
    );
  });

  it.each([[['-V']], [['--version']]])('prints the version for -V and --version (%j)', async (args) => {
    const run = await runWith(args);
    expect(run.outcome).toEqual(printed(run.version));
  });

  it.each(
    (['sign', 'setup'] as const).flatMap((name) => [
      [name, ['help', name]],
      [name, [name, '--help']],
      [name, [name, '-h']],
      [name, [name, faker.lorem.word(), '--help']],
    ]),
  )('prints the command help for --help and -h without running it (%s, %j)', async (name, args) => {
    const run = await runWith(args);
    expect(run.outcome).toEqual(printed(helpOf(run, name)));
  });
});

describe('runCli commands', () => {
  it.each(['sign', 'setup'] as const)(
    'runs the command with the remaining arguments and returns its exit code (%s)',
    async (name) => {
      const rest = faker.helpers.multiple(() => faker.lorem.word(), { count: { min: 0, max: 3 } });
      const exitCode = faker.number.int({ min: 0, max: 255 });
      const run = await runWith([name, ...rest], exitCode);
      expect(run.outcome).toEqual({
        code: exitCode,
        stdout: '',
        stderr: '',
        setupRuns: name === 'setup' ? [rest] : [],
        signRuns: name === 'sign' ? [rest] : [],
      });
    },
  );

  it('refuses an unknown command', async () => {
    const name = unknownName();
    expect((await runWith([name, faker.lorem.word()])).outcome).toEqual(refused(name));
  });

  it('refuses help for an unknown command', async () => {
    const name = unknownName();
    expect((await runWith(['help', name])).outcome).toEqual(refused(name));
  });

  it('refuses an option in place of a command', async () => {
    expect((await runWith(['--signer', fakeAddress()])).outcome).toEqual(refused('--signer'));
  });
});
