import { loaderOf } from '#src/testing/loader-of.ts';
import type { Run } from '#src/testing/testing.types.ts';
import { runGuarded } from '#src/testing/guarded-run.ts';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import type { SafeModule } from '#src/modules/safe/safe.types.ts';
import { createSafeRoute } from '#src/modules/safe/safe.route.ts';
import type { GroupRoute } from '#src/core/router/router.types.ts';
import { createSafeModule } from '#src/modules/safe/safe.module.ts';
import type { RunFakes, GuardedApp } from '#src/testing/run-fakes.types.ts';

/**
 * Builds the `safe` group as the app does.
 *
 * @param {GuardedApp} app - The guards, stdout and the network.
 *
 * @returns {GroupRoute} The group, its commands guarded.
 */
function safeRoute({ guards, stdout, http }: GuardedApp): GroupRoute {
  return createSafeRoute(loaderOf(createSafeModule({ stdout, http })), loaderOf(guards.card), loaderOf(guards.signer));
}

/**
 * Runs one `ykwallet safe` command with fakes, through its route and the real PIN guard; the terminal's screen is stderr.
 *
 * @param {readonly [keyof SafeModule, ...string[]]} words - The words after `safe`: the command, then its arguments.
 * @param {FakeReader[][]} readerSets - Readers per PC/SC context: the first for discovery, then one per session.
 * @param {readonly string[]} [typed] - Keystrokes for each prompt, in order.
 * @param {RunFakes} [fakes] - Signals, terminal, configuration and network to use instead of fresh ones (no
 * configuration file, a network that answers nothing).
 *
 * @returns {Promise<Run>} The exit code, both outputs, and the fakes for further checks.
 */
export async function runSafe(
  words: readonly [keyof SafeModule, ...string[]],
  readerSets: FakeReader[][],
  typed: readonly string[] = [],
  fakes: RunFakes = {},
): Promise<Run> {
  return await runGuarded(safeRoute, ['safe', ...words], { readerSets, typed, fakes });
}
