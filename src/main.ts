// Entry point of the yksafe command, as Nest's main.ts: builds the app module from the real process and runs it. This
// is the only file that touches `process`, `node:crypto` randomness and the clock.
import process from 'node:process';
import { randomBytes } from 'node:crypto';
import { createAppModule } from '#src/app.module.ts';
import packageJson from '../package.json' with { type: 'json' };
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
});

process.exitCode = await app.run(process.argv.slice(2));
