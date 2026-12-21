// Entry point of the ykwallet command, as Nest's main.ts: builds the app module from the real process and runs it. This
// is the only file that touches `process`, `node:crypto` randomness, the clock, the file system and the network.
import { homedir } from 'node:os';
import process from 'node:process';
import { dirname } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createAppModule } from '#src/app.module.ts';
import packageJson from '../package.json' with { type: 'json' };
import { spawnProgram } from '#src/shared/process/spawn-program.ts';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { createProcessSignals } from '#src/core/terminal/process-signals.ts';

const app = createAppModule({
  packageJson,
  nodeVersion: process.versions.node,
  terminal: process.stdin,
  stdout: process.stdout,
  stderr: process.stderr,
  signals: createProcessSignals(),
  random: randomBytes,
  now: Date.now,
  configSources: {
    environment: process.env,
    homeDirectory: homedir(),
    files: {
      readText: (path: string): Promise<string> => readFile(path, 'utf8'),
      writeText: (path: string, text: string): Promise<void> => writeFile(path, text, 'utf8'),
      makeDirectory: async (path: string): Promise<void> => {
        await mkdir(path, { recursive: true });
      },
    },
  },
  http: fetch,
  platform: process.platform,
  // This file runs from src/ in a clone and from dist/ in an install: either way package.json is one folder up.
  packageFolder: dirname(import.meta.dirname),
  runProgram: spawnProgram,
  realPath: (path: string): Promise<string> => realpath(path),
});

process.exitCode = await app.run(process.argv.slice(2));
