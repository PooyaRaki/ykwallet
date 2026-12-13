import type { AppRuntime } from '#src/app.types.ts';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { createAppModule } from '#src/app.module.ts';
import { expect, describe, test as it } from 'vitest';
import { CLI_MESSAGES } from '#src/cli/cli.messages.ts';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { formatVersion } from '#src/shared/version/version.ts';
import { MODE_MESSAGES } from '#src/modules/mode/mode.messages.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { fakeBytes, fakeVersion, fakeTimestamp, fakePackageJson } from '#src/testing/faker.ts';

/**
 * A process runtime made of fakes, on a supported Node.js.
 *
 * @returns {AppRuntime & { readonly stdout: FakeOutput; readonly stderr: FakeOutput }} The runtime, with its outputs.
 */
function fakeRuntime(): AppRuntime & { readonly stdout: FakeOutput; readonly stderr: FakeOutput } {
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
  };
}

describe('createAppModule', () => {
  it('composes the setup, fetch, sign, push, address and mode modules, in that order', async () => {
    const runtime = fakeRuntime();
    expect(await createAppModule(runtime).run(['help'])).toBe(0);
    const commands = [
      { name: 'setup', summary: SETUP_MESSAGES.summary },
      { name: 'fetch', summary: FETCH_MESSAGES.summary },
      { name: 'sign', summary: SIGN_MESSAGES.summary },
      { name: 'push', summary: PUSH_MESSAGES.summary },
      { name: 'address', summary: ADDRESS_MESSAGES.summary },
      { name: 'mode', summary: MODE_MESSAGES.summary },
    ];
    expect(runtime.stdout.text).toBe(`${CLI_MESSAGES.overview(commands)}\n`);
  });

  it.each([
    ['setup', SETUP_MESSAGES.usage],
    ['fetch', FETCH_MESSAGES.noChainId(FETCH_MESSAGES.usage)],
    ['push', PUSH_MESSAGES.twoArguments(PUSH_MESSAGES.usage)],
    ['address', ADDRESS_MESSAGES.noArguments(ADDRESS_MESSAGES.usage)],
  ])(
    'routes to the %s module, which refuses a wrong argument before any card or service is touched',
    async (name, message) => {
      const runtime = fakeRuntime();
      expect(await createAppModule(runtime).run([name, 'extra'])).toBe(1);
      expect(runtime.stderr.text).toBe(errorLine(message));
    },
  );
});
