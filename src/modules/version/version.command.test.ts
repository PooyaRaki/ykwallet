import { faker } from '@faker-js/faker';
import { loaderOf } from '#src/testing/loader-of.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import type { VersionModule } from '#src/modules/version/version.types.ts';
import { createVersionRoute } from '#src/modules/version/version.route.ts';
import { VERSION_MESSAGES } from '#src/modules/version/version.messages.ts';
import { createVersionModule } from '#src/modules/version/version.module.ts';
import { fakeFlag, fakeWord, fakeVersion, fakePackageJson } from '#src/testing/faker.ts';

/**
 * Builds the version route over a random `package.json`.
 *
 * @returns {{ route: CommandRoute; module: VersionModule; stdout: FakeOutput; stderr: FakeOutput; version: string }}
 * The route, its module, its outputs and the version it should print.
 */
function versionRun(): {
  route: CommandRoute;
  module: VersionModule;
  stdout: FakeOutput;
  stderr: FakeOutput;
  version: string;
} {
  const packageJson = fakePackageJson(fakeVersion());
  const stdout = new FakeOutput();
  const stderr = new FakeOutput();
  const module = createVersionModule({ stdout, stderr, packageJson });
  return { route: createVersionRoute(loaderOf(module)), module, stdout, stderr, version: packageJson.version };
}

describe('version command', () => {
  it('prints the package version and returns 0', async () => {
    const { route, stdout, stderr, version } = versionRun();
    expect(await route.run([])).toBe(0);
    expect(stdout.text).toBe(`${version}\n`);
    expect(stderr.text).toBe('');
  });

  it('refuses a positional', async () => {
    const { route, stdout, stderr } = versionRun();
    expect(await route.run([fakeWord()])).toBe(1);
    expect(stderr.text).toBe(errorLine(VERSION_MESSAGES.noArguments));
    expect(stdout.text).toBe('');
  });

  it('refuses an unknown flag', async () => {
    const { route, stderr } = versionRun();
    const flag = fakeFlag();
    expect(await route.run([flag])).toBe(1);
    expect(stderr.text).toBe(errorLine(ROUTER_MESSAGES.unknownOption(flag, [])));
  });

  it('checks its arguments without printing', () => {
    const { module, stdout } = versionRun();
    expect(() => module.check([])).not.toThrow();
    expect(() => module.check([fakeWord()])).toThrow(VERSION_MESSAGES.noArguments);
    expect(stdout.text).toBe('');
  });

  it('throws at creation for a package.json without a semantic version', () => {
    const packageJson = { version: faker.lorem.word() };
    expect(() => createVersionModule({ stdout: new FakeOutput(), stderr: new FakeOutput(), packageJson })).toThrow();
  });

  it('builds its route with its summary and help', () => {
    const { route } = versionRun();
    expect(route.summary).toBe(VERSION_MESSAGES.summary);
    expect(route.help).toBe(VERSION_MESSAGES.help);
  });
});
