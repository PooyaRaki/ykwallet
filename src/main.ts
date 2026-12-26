// Entry point of the ykwallet command, as Nest's main.ts: builds the app module from the real process and runs it. This
// is the only file that touches `process`, `node:crypto` randomness, the clock, the file system and the network.
//
// Every text is picked while its file loads, so the language setting comes first and the app is imported after it. A
// static import here must not reach a messages file; `src/startup.test.ts` checks that.
import { homedir } from 'node:os';
import process from 'node:process';
import { dirname } from 'node:path';
import fileSystem from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import type { Locale } from '#src/shared/i18n/i18n.types.ts';
import packageJson from '../package.json' with { type: 'json' };
import type { ConfigSources } from '#src/core/config/config.types.ts';
import { LANGUAGE_VARIABLE } from '#src/shared/i18n/i18n.constants.ts';
import { createSourcesModule } from '#src/core/config/sources.module.ts';
import { createLanguageModule } from '#src/core/config/language.module.ts';
import { createProcessSignals } from '#src/core/terminal/process-signals.ts';
import type { ProgramResult, ProgramRequest } from '#src/shared/process/process.types.ts';

const configSources: ConfigSources = createSourcesModule({
  environment: process.env,
  homeDirectory: homedir(),
  fileSystem,
});

const language: Locale | undefined = await createLanguageModule(configSources).load();
if (language !== undefined) {
  // An empty variable counts as unset.
  process.env[LANGUAGE_VARIABLE] ||= language;
}

const { createAppModule }: typeof import('#src/app.module.ts') = await import('#src/app.module.ts');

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
  runProgram: async (request: ProgramRequest): Promise<ProgramResult> =>
    (await import('#src/shared/process/spawn-program.ts')).spawnProgram(request),
  appendText: (path: string, text: string): Promise<void> => fileSystem.appendFile(path, text, 'utf8'),
  realPath: (path: string): Promise<string> => fileSystem.realpath(path),
});

process.exitCode = await app.run(process.argv.slice(2));
