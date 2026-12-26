import { fakeBytes } from '#src/testing/faker.ts';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { fakePcsc } from '#src/testing/fake-pcsc.ts';
import { loaderOf } from '#src/testing/loader-of.ts';
import type { Run } from '#src/testing/testing.types.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { timing } from '#src/testing/testing.constants.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { Route } from '#src/core/router/router.types.ts';
import { runConfigModule } from '#src/testing/fake-config.ts';
import { resolveRoute } from '#src/core/router/resolve-route.ts';
import { createGuardModule } from '#src/core/guard/guard.module.ts';
import { recordingSessions } from '#src/testing/recording-sessions.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import type { GuardedApp, GuardedRunSetup } from '#src/testing/run-fakes.types.ts';

/**
 * Runs the command some words reach, as the router does.
 *
 * @param {Route} route - The command or its group.
 * @param {readonly string[]} words - The words that reach the command, then its arguments.
 *
 * @returns {Promise<number>} The exit code.
 * @throws {TypeError} If the words reach no command.
 */
async function runRoute(route: Route, words: readonly string[]): Promise<number> {
  const [name = ''] = words;
  const match = await resolveRoute([{ names: [name], load: loaderOf(route) }], words);
  if (match.kind !== 'found' || match.route?.kind !== 'command') {
    throw new TypeError(`Not a command: ${words.join(' ')}`);
  }
  return await match.route.run(match.rest);
}

/**
 * Runs a guarded command with fakes as the app does: through its route and the real PIN guard. The terminal's screen is
 * stderr.
 *
 * @param {(app: GuardedApp) => Route} routeOf - Builds the route under test, a command or its group.
 * @param {readonly string[]} words - The words that reach the command, then its arguments.
 * @param {GuardedRunSetup} setup - The readers, the keystrokes and the fakes.
 *
 * @returns {Promise<Run>} The exit code, both outputs, and the fakes for further checks.
 * @throws {TypeError} If the words reach no command.
 */
export async function runGuarded(
  routeOf: (app: GuardedApp) => Route,
  words: readonly string[],
  { readerSets, typed = [], fakes = {} }: GuardedRunSetup,
): Promise<Run> {
  const { signals = new FakeSignals(), terminal = new FakeTerminal(), http = new FakeHttp([]) } = fakes;
  typed.map((keys) => terminal.willType(keys));
  const stdout = new FakeOutput();
  const { factory, contexts } = fakePcsc(...readerSets);
  const { yubiKey, allowlists } = recordingSessions(createYubiKeyModule({ createPcscContext: factory, timing }));
  const guards = createGuardModule({
    terminal,
    stdout,
    stderr: terminal.screen,
    signals,
    yubiKey,
    config: runConfigModule(fakes),
  });
  const route = routeOf({ guards, stdout, http: http.fetch, random: fakes.random ?? fakeBytes });
  const exitCode = await runRoute(route, words);
  return { exitCode, stdout: stdout.text, stderr: terminal.screen.text, terminal, contexts, signals, allowlists };
}
