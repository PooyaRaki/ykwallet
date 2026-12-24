// Entry point of the ykwallet command, as Nest's main.ts: builds the app module from the real process and runs it. This
// is the only file that touches `process`, `node:crypto` randomness, the clock, the file system and the network.
//
// Every text is picked while its file loads, so the language setting comes first and the app is imported after it. A
// static import here must not reach a messages file; `src/startup.test.ts` checks that.
import { homedir } from 'node:os';
import process from 'node:process';
import { dirname } from 'node:path';
import { randomBytes } from 'node:crypto';
import type { Locale } from '#src/shared/i18n/i18n.types.ts';
import packageJson from '../package.json' with { type: 'json' };
import type { ConfigSources } from '#src/core/config/config.types.ts';
import { LANGUAGE_VARIABLE } from '#src/shared/i18n/i18n.constants.ts';
import { API_KEY_VARIABLE } from '#src/core/config/config.constants.ts';
import { createLanguageModule } from '#src/core/config/language.module.ts';
import { createProcessSignals } from '#src/core/terminal/process-signals.ts';
import { mkdir, rename, readFile, realpath, writeFile, appendFile } from 'node:fs/promises';

/** The environment as the app reads it: a copy, so the API key can leave the one that child processes (npm) inherit. */
const environment: ConfigSources['environment'] = { ...process.env };
Reflect.deleteProperty(process.env, API_KEY_VARIABLE);

/** The folder and file modes of the configuration: readable by their owner only, since it can hold an API key. */
const PRIVATE_MODE = { FOLDER: 0o700, FILE: 0o600 } as const;

const configSources: ConfigSources = {
  environment,
  homeDirectory: homedir(),
  files: {
    readText: (path: string): Promise<string> => readFile(path, 'utf8'),
    writeText: (path: string, text: string): Promise<void> =>
      writeFile(path, text, { encoding: 'utf8', mode: PRIVATE_MODE.FILE }),
    rename: (from: string, to: string): Promise<void> => rename(from, to),
    makeDirectory: async (path: string): Promise<void> => {
      await mkdir(path, { recursive: true, mode: PRIVATE_MODE.FOLDER });
    },
  },
};

const language: Locale | undefined = await createLanguageModule(configSources).load();
if (language !== undefined) {
  // An empty variable counts as unset.
  process.env[LANGUAGE_VARIABLE] ||= language;
}

const { createAppModule }: typeof import('#src/app.module.ts') = await import('#src/app.module.ts');
const { spawnProgram }: typeof import('#src/shared/process/spawn-program.ts') = await import(
  '#src/shared/process/spawn-program.ts'
);

const app = createAppModule({
  packageJson,
  nodeVersion: process.versions.node,
  terminal: process.stdin,
  stdout: process.stdout,
  stderr: process.stderr,
  signals: createProcessSignals(),
  random: randomBytes,
  now: Date.now,
  configSources,
  http: fetch,
  platform: process.platform,
  // This file runs from src/ in a clone and from dist/ in an install: either way package.json is one folder up.
  packageFolder: dirname(import.meta.dirname),
  runProgram: spawnProgram,
  appendText: (path: string, text: string): Promise<void> => appendFile(path, text, 'utf8'),
  realPath: (path: string): Promise<string> => realpath(path),
});

process.exitCode = await app.run(process.argv.slice(2));
