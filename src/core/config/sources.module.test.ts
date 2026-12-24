import { join } from 'node:path';
import { tmpdir } from 'node:os';
import process from 'node:process';
import { faker } from '@faker-js/faker';
import fileSystem from 'node:fs/promises';
import { fakeApiKey } from '#src/testing/faker.ts';
import { vi, expect, describe, test as it } from 'vitest';
import { spawnProgram } from '#src/shared/process/spawn-program.ts';
import type { ConfigSources } from '#src/core/config/config.types.ts';
import { createSourcesModule } from '#src/core/config/sources.module.ts';
import { configText, writePlainConfig } from '#src/core/config/config-loader.ts';
import { API_KEY_VARIABLE, DEFAULT_SETTINGS, CONFIG_HOME_VARIABLE } from '#src/core/config/config.constants.ts';

/**
 * Builds the sources over the real file system.
 *
 * @param {Record<string, string | undefined>} [environment] - The process environment (default: empty).
 *
 * @returns {ConfigSources} The sources.
 */
function realSources(environment: Record<string, string | undefined> = {}): ConfigSources {
  return createSourcesModule({ environment, homeDirectory: tmpdir(), fileSystem });
}

/**
 * Reads the permission bits of a file or folder.
 *
 * @param {string} path - The file or folder.
 *
 * @returns {Promise<number>} The bits, such as `0o600`.
 */
async function permissionsOf(path: string): Promise<number> {
  return (await fileSystem.stat(path)).mode % 0o1000;
}

/**
 * Runs `work` with a new temporary folder, and deletes the folder after it.
 *
 * @param {(root: string) => Promise<void>} work - What needs the folder.
 */
async function withTempFolder(work: (root: string) => Promise<void>): Promise<void> {
  const root = await fileSystem.mkdtemp(join(tmpdir(), 'ykwallet-'));
  try {
    await work(root);
  } finally {
    await fileSystem.rm(root, { recursive: true });
  }
}

describe.runIf(process.platform !== 'win32')('createSourcesModule file modes', () => {
  it('creates folders and files only their owner can read', () =>
    withTempFolder(async (root) => {
      const { files } = realSources();
      const folder = join(root, faker.string.uuid());
      const file = join(folder, faker.string.uuid());
      await files.makeDirectory(folder);
      await files.writeText(file, faker.lorem.sentence());
      expect([await permissionsOf(folder), await permissionsOf(file)]).toStrictEqual([0o700, 0o600]);
    }));

  it('replaces a file others can read by a private one', () =>
    withTempFolder(async (root) => {
      const { files } = realSources();
      const file = join(root, faker.string.uuid());
      const text = faker.lorem.sentence();
      await fileSystem.writeFile(file, faker.lorem.sentence());
      await fileSystem.chmod(file, 0o644);
      await files.writeText(file, text);
      expect([await permissionsOf(file), await files.readText(file)]).toStrictEqual([0o600, text]);
    }));

  it('leaves a plain configuration private when the old file was not', () =>
    withTempFolder(async (root) => {
      const { files } = realSources();
      const file = join(root, faker.string.uuid());
      await fileSystem.writeFile(file, faker.lorem.sentence());
      await fileSystem.chmod(file, 0o644);
      await writePlainConfig(files, file, DEFAULT_SETTINGS);
      expect([await permissionsOf(file), await files.readText(file)]).toStrictEqual([
        0o600,
        configText(DEFAULT_SETTINGS),
      ]);
      expect(await fileSystem.readdir(root)).toHaveLength(1);
    }));
});

describe('createSourcesModule files', () => {
  it('flushes a file to the disk, so a power cut cannot lose it once the card has its key', () =>
    withTempFolder(async (root) => {
      const writeFile = vi.fn(fileSystem.writeFile);
      const { files } = createSourcesModule({
        environment: {},
        homeDirectory: root,
        fileSystem: { ...fileSystem, writeFile },
      });
      const [file, text] = [join(root, faker.string.uuid()), faker.lorem.sentence()];
      await files.writeText(file, text);
      expect(writeFile).toHaveBeenCalledWith(file, text, expect.objectContaining({ flush: true }));
    }));

  it('reads back what it wrote, under a new name', () =>
    withTempFolder(async (root) => {
      const { files } = realSources();
      const [from, to] = [join(root, faker.string.uuid()), join(root, faker.string.uuid())];
      const text = faker.lorem.sentence();
      await files.writeText(from, text);
      await files.rename(from, to);
      expect(await files.readText(to)).toBe(text);
    }));
});

/**
 * An environment that finds a variable in any letter case, as `process.env` does on Windows.
 *
 * @param {Record<string, string | undefined>} variables - The variables, as they were set.
 *
 * @returns {Record<string, string | undefined>} The environment.
 */
function windowsEnvironment(variables: Record<string, string | undefined>): Record<string, string | undefined> {
  return new Proxy(variables, {
    get: (target: Record<string, string | undefined>, name: string | symbol): string | undefined =>
      Object.entries(target).find(([key]) => key.toLowerCase() === String(name).toLowerCase())?.[1],
  });
}

describe('createSourcesModule environment', () => {
  it.each([API_KEY_VARIABLE, CONFIG_HOME_VARIABLE])('finds %s set in lower case on Windows', (name) => {
    const value = fakeApiKey();
    const { environment } = realSources(windowsEnvironment({ [name.toLowerCase()]: value }));
    expect(environment[name]).toBe(value);
  });

  it('keeps the API key for the app and out of the environment child processes inherit', async () => {
    const before = process.env[API_KEY_VARIABLE];
    const apiKey = fakeApiKey();
    process.env[API_KEY_VARIABLE] = apiKey;
    try {
      const { environment } = realSources(process.env);
      const { stdout } = await spawnProgram({
        command: process.execPath,
        args: ['--eval', `process.stdout.write(String('${API_KEY_VARIABLE}' in process.env))`],
        shell: false,
        cwd: tmpdir(),
        output: 'capture',
      });
      expect({ app: environment[API_KEY_VARIABLE], child: stdout }).toStrictEqual({ app: apiKey, child: 'false' });
    } finally {
      Reflect.deleteProperty(process.env, API_KEY_VARIABLE);
      if (before !== undefined) {
        process.env[API_KEY_VARIABLE] = before;
      }
    }
  });
});
