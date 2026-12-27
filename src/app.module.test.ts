import type { AppRuntime } from '#src/app.types.ts';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { createAppModule } from '#src/app.module.ts';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { vi, expect, describe, test as it } from 'vitest';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakePrograms } from '#src/testing/fake-programs.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { ConfigCache } from '#src/core/config/config-cache.ts';
import { formatVersion } from '#src/shared/version/version.ts';
import { BTC_MESSAGES } from '#src/modules/btc/btc.messages.ts';
import { HELP_MESSAGES } from '#src/modules/help/help.messages.ts';
import { SAFE_MESSAGES } from '#src/modules/safe/safe.messages.ts';
import type { FakePackageJson } from '#src/testing/testing.types.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { UPDATE_MESSAGES } from '#src/modules/update/update.messages.ts';
import { BTC_SEND_MESSAGES } from '#src/modules/btc/send/send.messages.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { VERSION_MESSAGES } from '#src/modules/version/version.messages.ts';
import { REFUSED_ARGUMENTS } from '#src/testing/refused-arguments.constants.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';
import { BTC_BALANCE_MESSAGES } from '#src/modules/btc/balance/balance.messages.ts';
import { COMPLETION_MESSAGES } from '#src/modules/completion/completion.messages.ts';
import {
  fakeHash,
  fakeWord,
  fakeBytes,
  fakeVersion,
  fakeTimestamp,
  fakeGlobalRoot,
  fakePackageJson,
} from '#src/testing/faker.ts';

/** A command path from before `safe`, or the old `help` command, as help text might still name them. */
const OLD_PATH = /ykwallet (?:fetch|sign|push|help)\b/u;

/** A process runtime made of fakes, with its outputs and `package.json` readable by the test. */
type FakeRuntime = AppRuntime & {
  readonly stdout: FakeOutput;
  readonly stderr: FakeOutput;
  readonly packageJson: FakePackageJson;
};

/**
 * A process runtime made of fakes, on a supported Node.js.
 *
 * @returns {FakeRuntime} The runtime, with its outputs and its `package.json`.
 */
function fakeRuntime(): FakeRuntime {
  const node = fakeVersion();
  return {
    packageJson: fakePackageJson(node),
    nodeVersion: formatVersion(node),
    terminal: new FakeTerminal(),
    stdout: new FakeOutput(),
    stderr: new FakeOutput(),
    signals: new FakeSignals(),
    random: (length: number): Buffer => fakeBytes(length),
    now: (): number => fakeTimestamp(),
    configSources: fakeConfig().sources,
    http: new FakeHttp([]).fetch,
    platform: 'linux',
    packageFolder: fakeGlobalRoot(),
    runProgram: new FakePrograms().run,
    appendText: (): Promise<void> => Promise.resolve(),
    realPath: (path: string): Promise<string> => Promise.resolve(path),
  };
}

describe('createAppModule', () => {
  it('lists every command under Commands, and help and version under Options', async () => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(['--help'])).toBe(0);
    const commands = [
      { name: 'setup', summary: SETUP_MESSAGES.summary },
      { name: 'config', summary: CONFIG_COMMAND_MESSAGES.summary },
      { name: 'update', summary: UPDATE_MESSAGES.summary },
      { name: 'completion', summary: COMPLETION_MESSAGES.summary },
      { name: 'address', summary: ADDRESS_MESSAGES.summary },
      { name: 'safe', summary: SAFE_MESSAGES.summary },
      { name: 'btc', summary: BTC_MESSAGES.summary },
    ];
    const options = [
      { names: ['-h', '--help'], summary: HELP_MESSAGES.summary },
      { names: ['-v', '--version'], summary: VERSION_MESSAGES.summary },
    ];
    expect(runtime.stdout.text).toBe(`${HELP_MESSAGES.overview([], commands, options)}\n`);
  });

  it.each([[['safe']], [['safe', '--help']], [['safe', '-h']]])('shows the safe overview for %j', async (args) => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(args)).toBe(0);
    const commands = [
      { name: 'fetch', summary: FETCH_MESSAGES.summary },
      { name: 'sign', summary: SIGN_MESSAGES.summary },
      { name: 'push', summary: PUSH_MESSAGES.summary },
    ];
    const options = [{ names: ['-h', '--help'], summary: HELP_MESSAGES.summary }];
    expect(runtime.stdout.text).toBe(`${HELP_MESSAGES.overview(['safe'], commands, options)}\n`);
  });

  it.each(['encrypt', 'decrypt'])('knows no config %s', async (name) => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(['config', name])).toBe(1);
    expect(runtime.stdout.text).toBe('');
    expect(runtime.stderr.text).toContain(name);
  });

  it.each([[['config']], [['config', '--help']]])('shows the config overview for %j', async (args) => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(args)).toBe(0);
    const commands = [
      { name: 'api-key', summary: CONFIG_COMMAND_MESSAGES.apiKeySummary },
      { name: 'unblock-pin', summary: CONFIG_COMMAND_MESSAGES.unblockPinSummary },
    ];
    const options = [{ names: ['-h', '--help'], summary: HELP_MESSAGES.summary }];
    expect(runtime.stdout.text).toBe(`${HELP_MESSAGES.overview(['config'], commands, options)}\n`);
  });

  it.each([[['btc']], [['btc', '--help']]])('shows the btc overview for %j, listing its commands', async (args) => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(args)).toBe(0);
    const commands = [
      { name: 'balance', summary: BTC_BALANCE_MESSAGES.summary },
      { name: 'send', summary: BTC_SEND_MESSAGES.summary },
    ];
    const options = [{ names: ['-h', '--help'], summary: HELP_MESSAGES.summary }];
    expect(runtime.stdout.text).toBe(`${HELP_MESSAGES.overview(['btc'], commands, options)}\n`);
  });

  it('knows no btc address: address prints the Bitcoin address too', async () => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(['btc', 'address'])).toBe(1);
    expect(runtime.stdout.text).toBe('');
    expect(runtime.stderr.text).toBe(errorLine(ROUTER_MESSAGES.unknownCommand('address', ['btc'])));
  });

  it('prints the version for -v', async () => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(['-v'])).toBe(0);
    expect(runtime.stdout.text).toBe(`${runtime.packageJson.version}\n`);
  });
});

describe('createAppModule routing', () => {
  it.each(REFUSED_ARGUMENTS)(
    'routes %j to its module, which refuses a wrong argument before any card or service is touched',
    async (args, message) => {
      const runtime = fakeRuntime();
      expect(await createAppModule(runtime).run(args)).toBe(1);
      expect(runtime.stderr.text).toBe(errorLine(message));
    },
  );

  it.each([
    [['sign'], ROUTER_MESSAGES.unknownCommand('sign', [])],
    [['fetch'], ROUTER_MESSAGES.unknownCommand('fetch', [])],
    [['push'], ROUTER_MESSAGES.unknownCommand('push', [])],
    [['mode'], ROUTER_MESSAGES.unknownCommand('mode', [])],
    [['help'], ROUTER_MESSAGES.unknownCommand('help', [])],
    [['version'], ROUTER_MESSAGES.unknownCommand('version', [])],
    [['safe', 'help'], ROUTER_MESSAGES.unknownCommand('help', ['safe'])],
    [['safe', '-v'], ROUTER_MESSAGES.unknownOption('-v', ['safe'])],
    [['btc', 'receive'], ROUTER_MESSAGES.unknownCommand('receive', ['btc'])],
  ])('refuses %j at its level', async (args, message) => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(args)).toBe(1);
    expect(runtime.stderr.text).toBe(errorLine(message));
    expect(runtime.stdout.text).toBe('');
  });
});

describe('createAppModule clean-up', () => {
  it('destroys the decrypted settings when a command that uses them ends', async () => {
    const clear = vi.spyOn(ConfigCache.prototype, 'clear');
    try {
      expect(await createAppModule(fakeRuntime()).run(['address', fakeWord()])).toBe(1);
      expect(clear).toHaveBeenCalledTimes(1);
    } finally {
      clear.mockRestore();
    }
  });
});

describe('createAppModule update', () => {
  it('asks npm for the latest release without unlocking the encrypted configuration', async () => {
    const http = new FakeHttp([{ status: 404, body: '' }]);
    const configSources = fakeConfig({ config: {} }).sources;
    const runtime = { ...fakeRuntime(), configSources, http: http.fetch };
    expect(await createAppModule(runtime).run(['update'])).toBe(1);
    expect(runtime.stderr.text).toBe(errorLine(UPDATE_MESSAGES.notPublished));
    expect(http.requests).toHaveLength(1);
  });
});

describe('createAppModule help among arguments', () => {
  it.each([['-h'], ['--h'], ['--help']])('shows the help of safe sign for %s after a safeTxHash', async (flag) => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(['safe', 'sign', fakeHash(), flag])).toBe(0);
    expect(runtime.stdout.text).toBe(`${SIGN_MESSAGES.help}\n`);
    expect(runtime.stderr.text).toBe('');
  });

  it('shows the help after an option left without its value', async () => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(['safe', 'sign', fakeHash(), '--chain-id', '--help'])).toBe(0);
    expect(runtime.stdout.text).toBe(`${SIGN_MESSAGES.help}\n`);
  });

  it('shows the help when --help comes before the safeTxHash', async () => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(['safe', 'sign', '--help', fakeHash()])).toBe(0);
    expect(runtime.stdout.text).toBe(`${SIGN_MESSAGES.help}\n`);
    expect(runtime.stderr.text).toBe('');
  });
});

describe('createAppModule help text', () => {
  it.each([
    [[]],
    [['setup']],
    [['config']],
    [['config', 'api-key']],
    [['config', 'unblock-pin']],
    [['address']],
    [['safe']],
    [['safe', 'fetch']],
    [['safe', 'sign']],
    [['safe', 'push']],
    [['--version']],
  ])('never shows an old command path in the help of %j', async (path) => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run([...path, '--help'])).toBe(0);
    expect(runtime.stdout.text).not.toMatch(OLD_PATH);
  });
});
