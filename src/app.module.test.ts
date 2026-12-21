import type { AppRuntime } from '#src/app.types.ts';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { createAppModule } from '#src/app.module.ts';
import { expect, describe, test as it } from 'vitest';
import { CLI_MESSAGES } from '#src/cli/cli.messages.ts';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakePrograms } from '#src/testing/fake-programs.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { formatVersion } from '#src/shared/version/version.ts';
import { BTC_MESSAGES } from '#src/modules/btc/btc.messages.ts';
import { fakeP2wpkhAddress } from '#src/testing/faker-bitcoin.ts';
import { HELP_MESSAGES } from '#src/modules/help/help.messages.ts';
import { MODE_MESSAGES } from '#src/modules/mode/mode.messages.ts';
import { SAFE_MESSAGES } from '#src/modules/safe/safe.messages.ts';
import type { FakePackageJson } from '#src/testing/testing.types.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { UPDATE_MESSAGES } from '#src/modules/update/update.messages.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { BTC_SEND_MESSAGES } from '#src/modules/btc/send/send.messages.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { VERSION_MESSAGES } from '#src/modules/version/version.messages.ts';
import { fakeRelease, fakeRegistryAnswer } from '#src/testing/fake-release.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';
import { BTC_ADDRESS_MESSAGES } from '#src/modules/btc/address/address.messages.ts';
import { BTC_BALANCE_MESSAGES } from '#src/modules/btc/balance/balance.messages.ts';
import { COMPLETION_MESSAGES } from '#src/modules/completion/completion.messages.ts';
import {
  fakeFlag,
  fakeHash,
  fakeBytes,
  fakeChainId,
  fakeVersion,
  fakeTimestamp,
  fakeGlobalRoot,
  fakePackageJson,
  fakeOwnerSignature,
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
      { name: 'mode', summary: MODE_MESSAGES.summary },
      { name: 'config', summary: CONFIG_COMMAND_MESSAGES.summary },
      { name: 'update', summary: UPDATE_MESSAGES.summary },
      { name: 'completion', summary: COMPLETION_MESSAGES.summary },
      { name: 'address', summary: ADDRESS_MESSAGES.summary },
      { name: 'safe', summary: SAFE_MESSAGES.summary },
      { name: 'btc', summary: BTC_MESSAGES.summary },
    ];
    const options = [
      { names: ['-h', '--help'], summary: HELP_MESSAGES.summary },
      { names: ['-V', '--version'], summary: VERSION_MESSAGES.summary },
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

  it.each([[['config']], [['config', '--help']]])('shows the config overview for %j', async (args) => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(args)).toBe(0);
    const commands = [
      { name: 'encrypt', summary: CONFIG_COMMAND_MESSAGES.encryptSummary },
      { name: 'decrypt', summary: CONFIG_COMMAND_MESSAGES.decryptSummary },
      { name: 'api-key', summary: CONFIG_COMMAND_MESSAGES.apiKeySummary },
    ];
    const options = [{ names: ['-h', '--help'], summary: HELP_MESSAGES.summary }];
    expect(runtime.stdout.text).toBe(`${HELP_MESSAGES.overview(['config'], commands, options)}\n`);
  });

  it.each([[['btc']], [['btc', '--help']]])('shows the btc overview for %j, listing its commands', async (args) => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(args)).toBe(0);
    const commands = [
      { name: 'address', summary: BTC_ADDRESS_MESSAGES.summary },
      { name: 'balance', summary: BTC_BALANCE_MESSAGES.summary },
      { name: 'send', summary: BTC_SEND_MESSAGES.summary },
    ];
    const options = [{ names: ['-h', '--help'], summary: HELP_MESSAGES.summary }];
    expect(runtime.stdout.text).toBe(`${HELP_MESSAGES.overview(['btc'], commands, options)}\n`);
  });

  it('prints the version for -V', async () => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(['-V'])).toBe(0);
    expect(runtime.stdout.text).toBe(`${runtime.packageJson.version}\n`);
  });
});

describe('createAppModule routing', () => {
  it.each([
    [['setup', 'extra'], SETUP_MESSAGES.usage],
    [['safe', 'fetch', 'extra'], FETCH_MESSAGES.noChainId(FETCH_MESSAGES.usage)],
    [['safe', 'push', 'extra'], PUSH_MESSAGES.twoArguments(PUSH_MESSAGES.usage)],
    [['completion', 'install', 'zsh', 'extra'], COMPLETION_MESSAGES.oneShell(COMPLETION_MESSAGES.usage)],
    [['address', 'extra'], ADDRESS_MESSAGES.noArguments(ADDRESS_MESSAGES.usage)],
    [['btc', 'address', 'extra'], BTC_ADDRESS_MESSAGES.noArguments(BTC_ADDRESS_MESSAGES.usage)],
  ])(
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
    [['help'], ROUTER_MESSAGES.unknownCommand('help', [])],
    [['version'], ROUTER_MESSAGES.unknownCommand('version', [])],
    [['safe', 'help'], ROUTER_MESSAGES.unknownCommand('help', ['safe'])],
    [['safe', '-V'], ROUTER_MESSAGES.unknownOption('-V', ['safe'])],
    [['btc', 'receive'], ROUTER_MESSAGES.unknownCommand('receive', ['btc'])],
  ])('refuses %j at its level', async (args, message) => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(args)).toBe(1);
    expect(runtime.stderr.text).toBe(errorLine(message));
    expect(runtime.stdout.text).toBe('');
  });
});

describe('createAppModule mode', () => {
  it.each([
    [['safe', 'fetch', fakeHash(), '--chain-id', String(fakeChainId())], CLI_MESSAGES.onlineOnly(['safe', 'fetch'])],
    [['safe', 'push', fakeHash(), fakeOwnerSignature()], CLI_MESSAGES.onlineOnly(['safe', 'push'])],
    [['btc', 'balance'], CLI_MESSAGES.onlineOnly(['btc', 'balance'])],
    [['btc', 'send', fakeP2wpkhAddress('mainnet'), 'max'], CLI_MESSAGES.onlineOnly(['btc', 'send'])],
  ])('refuses %j offline before anything is sent', async (args, message) => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(args)).toBe(1);
    expect(runtime.stderr.text).toBe(errorLine(message));
  });

  it('routes fetch and push online to their modules, which ask for their services', async () => {
    const chainId = fakeChainId();
    const runtime = {
      ...fakeRuntime(),
      terminal: new FakeTerminal(false),
      configSources: fakeConfig({ config: { mode: 'online' } }).sources,
    };
    const app = createAppModule(runtime);
    expect(await app.run(['safe', 'fetch', fakeHash(), '--chain-id', String(chainId)])).toBe(1);
    expect(await app.run(['safe', 'push', fakeHash(), fakeOwnerSignature()])).toBe(1);
    const lines = [SAFE_API_MESSAGES.noTxService(chainId), SAFE_API_MESSAGES.noQueueService];
    expect(runtime.stderr.text).toBe(lines.map(errorLine).join(''));
  });

  it('writes a plain configuration and asks to encrypt it, without touching a card', async () => {
    const terminal = new FakeTerminal();
    terminal.willType(`${YUBIKEY_MESSAGES.offerEncryptionAnswers.never}\r`);
    const config = fakeConfig();
    const runtime = { ...fakeRuntime(), terminal, stderr: terminal.screen, configSources: config.sources };
    expect(await createAppModule(runtime).run(['mode', 'online'])).toBe(0);
    expect(terminal.screen.text).toContain(YUBIKEY_MESSAGES.offerEncryptionPrompt);
    expect(JSON.parse(config.text() ?? '')).toMatchObject({ mode: 'online', encryptionPrompt: false });
  });
});

describe('createAppModule update', () => {
  it('refuses update offline without a request or a program', async () => {
    const http = new FakeHttp([]);
    const programs = new FakePrograms();
    const runtime = { ...fakeRuntime(), http: http.fetch, runProgram: programs.run };
    expect(await createAppModule(runtime).run(['update'])).toBe(1);
    expect(runtime.stderr.text).toBe(errorLine(CLI_MESSAGES.onlineOnly(['update'])));
    expect([...http.requests, ...programs.requests]).toStrictEqual([]);
  });

  it('routes update online to its module, for the running copy and its folder', async () => {
    const programs = new FakePrograms([{ exitCode: 0, stdout: fakeGlobalRoot() }]);
    const latest = fakeRelease({ version: '10.0.0', minimumNode: { major: 0, minor: 0, patch: 0 } });
    const runtime = {
      ...fakeRuntime(),
      configSources: fakeConfig({ config: { mode: 'online' } }).sources,
      http: new FakeHttp([{ status: 200, body: fakeRegistryAnswer(latest) }]).fetch,
      runProgram: programs.run,
    };
    expect(await createAppModule(runtime).run(['update'])).toBe(1);
    expect(runtime.stderr.text).toContain('ykwallet@10.0.0');
    expect(programs.requests).toMatchObject([
      { args: ['root', '--global'], cwd: runtime.configSources.homeDirectory, output: 'capture' },
    ]);
  });

  it('refuses setup online, and still shows its help', async () => {
    const runtime = { ...fakeRuntime(), configSources: fakeConfig({ config: { mode: 'online' } }).sources };
    expect(await createAppModule(runtime).run(['setup'])).toBe(1);
    expect(runtime.stderr.text).toBe(errorLine(CLI_MESSAGES.offlineOnly(['setup'])));
    expect(await createAppModule(runtime).run(['setup', '--help'])).toBe(0);
    expect(runtime.stdout.text).toBe(`${SETUP_MESSAGES.help}\n`);
  });
});

describe('createAppModule strict help', () => {
  it.each([[['setup']], [['mode']], [['address']], [['safe', 'fetch']], [['safe', 'sign']], [['safe', 'push']]])(
    'reports a bad flag typed before --help after %j, and prints no help',
    async (path) => {
      const runtime = fakeRuntime();
      const flag = fakeFlag();
      expect(await createAppModule(runtime).run([...path, flag, '--help'])).toBe(1);
      expect(runtime.stderr.text).toBe(errorLine(ROUTER_MESSAGES.unknownOption(flag, path)));
      expect(runtime.stdout.text).toBe('');
    },
  );

  it('reports a bad flag typed after --help, and prints no help', async () => {
    const runtime = fakeRuntime();
    const flag = fakeFlag();
    expect(await createAppModule(runtime).run(['safe', 'sign', '--help', flag])).toBe(1);
    expect(runtime.stderr.text).toBe(errorLine(ROUTER_MESSAGES.unknownOption(flag, ['safe', 'sign'])));
    expect(runtime.stdout.text).toBe('');
  });

  it('refuses a valid argument typed before --help, and prints no help', async () => {
    const runtime = fakeRuntime();
    const path = ['safe', 'sign'];
    expect(await createAppModule(runtime).run([...path, '--i-accept-old-firmware', '--help'])).toBe(1);
    expect(runtime.stderr.text).toBe(errorLine(ROUTER_MESSAGES.helpAlone('--help', path)));
    expect(runtime.stdout.text).toBe('');
  });
});

describe('createAppModule help text', () => {
  it.each([
    [[]],
    [['setup']],
    [['mode']],
    [['config']],
    [['config', 'encrypt']],
    [['config', 'decrypt']],
    [['config', 'api-key']],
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
