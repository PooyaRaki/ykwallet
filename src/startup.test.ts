import { join } from 'node:path';
import { glob, readFile } from 'node:fs/promises';
import { expect, describe, test as it } from 'vitest';
import { LOADED_IMPORT_PATTERN } from '#src/testing/testing.constants.ts';

/** The `src/` folder: this test sits at its root. */
const SOURCE_DIR: string = import.meta.dirname;

/** The files that only some commands need: every feature module, and the core below the terminal, router and CLI. */
const COMMAND_CODE = /^(?:modules|core\/(?:npm|apdu|pcsc|card|guard|config|wallet|crypto|openpgp|yubikey))\//u;

/**
 * Code a route file or a group module has no use for: the module, command, service, schemas or libraries of a feature,
 * and the core of {@link COMMAND_CODE}. Their text and constants are fine, since a help text needs them.
 */
const RUNNING_CODE: RegExp = new RegExp(
  `${COMMAND_CODE.source}(?!.*(?:\\.(?:messages|constants|route)\\.ts$|/locales/))`,
  'u',
);

/** The crypto libraries: heavy, so a text never brings one in. */
const CRYPTO_IMPORT = /^import (?!type )[^;]*from '(?:viem|@noble|@scure)[^']*'/mu;

/** The schema library: loaded with the schemas of a command that has input to check, never by the start itself. */
const ZOD_IMPORT = /^import (?!type )[^;]*from 'zod'/mu;

/** The library that builds Bitcoin addresses and transactions. */
const BITCOIN_IMPORT = /^import (?!type )[^;]*from '@scure\/btc-signer[^']*'/mu;

/**
 * Lists the files that import a library, among some files.
 *
 * @param {Iterable<string>} files - The files to read, relative to `src/`.
 * @param {RegExp} library - Matches an import of the library.
 *
 * @returns {Promise<string[]>} The files that match.
 */
async function importersOf(files: Iterable<string>, library: RegExp): Promise<string[]> {
  const sources = await Promise.all(
    Array.from(files, async (file) => ({ file, source: await readFile(join(SOURCE_DIR, file), 'utf8') })),
  );
  return sources.filter(({ source }) => library.test(source)).map(({ file }) => file);
}

/**
 * Collects every project file that loads together with one file, following its static imports.
 *
 * @param {string} entry - The first file, relative to `src/`.
 *
 * @returns {Promise<ReadonlySet<string>>} The files, relative to `src/`, the first one included.
 */
async function filesLoadedWith(entry: string): Promise<ReadonlySet<string>> {
  const files = new Set([entry]);
  // A set also visits what is added while it is walked.
  for (const file of files) {
    const source = await readFile(join(SOURCE_DIR, file), 'utf8');
    for (const [path] of source.matchAll(LOADED_IMPORT_PATTERN)) {
      files.add(path);
    }
  }
  return files;
}

/** Every route file: the text and flags of a command, loaded for its help without the command itself. */
const ROUTE_FILES: readonly string[] = await Array.fromAsync(glob('modules/**/*.route.ts', { cwd: SOURCE_DIR }));

/** What loads for every command, for a help text, for the version, and on the way to a command of a group. */
const LIGHT_FILES: readonly string[] = [
  'main.ts',
  'app.module.ts',
  'modules/help/help.module.ts',
  'modules/version/version.module.ts',
  'modules/safe/safe.module.ts',
  'modules/btc/btc.module.ts',
  ...ROUTE_FILES,
];

describe('a file that loads before a command does its work', () => {
  it.each(LIGHT_FILES)('%s loads no crypto library and no zod', async (entry) => {
    const files = await filesLoadedWith(entry);
    expect(await importersOf(files, CRYPTO_IMPORT)).toStrictEqual([]);
    expect(await importersOf(files, ZOD_IMPORT)).toStrictEqual([]);
  });
});

describe('main.ts', () => {
  it('loads no text before it knows the language', async () => {
    const files = await filesLoadedWith('main.ts');
    expect(files).toContain('core/config/language.module.ts');
    expect([...files].filter((file) => file.endsWith('.messages.ts'))).toStrictEqual([]);
  });
});

describe('app.module.ts', () => {
  it('loads no command, no guard and nothing of the card before it knows the command', async () => {
    const files = await filesLoadedWith('app.module.ts');
    expect(files).toContain('cli/cli.module.ts');
    expect([...files].filter((file) => COMMAND_CODE.test(file))).toStrictEqual([]);
  });
});

describe('a route file', () => {
  it.each(ROUTE_FILES)('%s loads no command, no guard, nothing of the card and no other route', async (route) => {
    const files = [...(await filesLoadedWith(route))].filter((file) => file !== route);
    expect(files.filter((file) => RUNNING_CODE.test(file) || file.endsWith('.route.ts'))).toStrictEqual([]);
  });
});

describe('a group module', () => {
  it.each(['modules/safe/safe.module.ts', 'modules/btc/btc.module.ts'])(
    '%s loads none of its commands',
    async (group) => {
      const files = [...(await filesLoadedWith(group))].filter((file) => file !== group);
      expect(files.filter((file) => RUNNING_CODE.test(file))).toStrictEqual([]);
    },
  );
});

describe('the modules of a command that uses a card', () => {
  it.each([
    'core/guard/guard.module.ts',
    'core/config/config.module.ts',
    'core/yubikey/yubikey.module.ts',
    'modules/address/address.module.ts',
    'modules/config/config.module.ts',
    'modules/safe/fetch/fetch.module.ts',
    'modules/safe/sign/sign.module.ts',
    'modules/safe/push/push.module.ts',
  ])('%s loads no Bitcoin library', async (module) => {
    expect(await importersOf(await filesLoadedWith(module), BITCOIN_IMPORT)).toStrictEqual([]);
  });
});
