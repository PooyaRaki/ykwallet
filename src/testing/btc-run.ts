import { loaderOf } from '#src/testing/loader-of.ts';
import type { Run } from '#src/testing/testing.types.ts';
import { runGuarded } from '#src/testing/guarded-run.ts';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import type { BtcModule } from '#src/modules/btc/btc.types.ts';
import { createBtcRoute } from '#src/modules/btc/btc.route.ts';
import { createBtcModule } from '#src/modules/btc/btc.module.ts';
import type { GroupRoute } from '#src/core/router/router.types.ts';
import type { GuardedApp, RandomRunFakes } from '#src/testing/run-fakes.types.ts';

/**
 * Builds the `btc` group as the app does.
 *
 * @param {GuardedApp} app - The guards, stdout and the network.
 *
 * @returns {GroupRoute} The group, its commands guarded.
 */
function btcRoute({ guards, stdout, http }: GuardedApp): GroupRoute {
  return createBtcRoute(loaderOf(createBtcModule({ stdout, http })), loaderOf(guards.bitcoin));
}

/**
 * Runs one `ykwallet btc` command with fakes, through its route and the real PIN guard; the terminal's screen is stderr.
 *
 * @param {readonly [keyof BtcModule, ...string[]]} words - The words after `btc`: the command, then its arguments.
 * @param {FakeReader[][]} readerSets - Readers per PC/SC context: the first for discovery, then one per session.
 * @param {readonly string[]} [typed] - Keystrokes for each prompt, in order.
 * @param {RandomRunFakes} [fakes] - Signals, terminal, configuration, network and random source to use instead of
 * fresh ones (no configuration file, a network that answers nothing, faker bytes).
 *
 * @returns {Promise<Run>} The exit code, both outputs, and the fakes for further checks.
 */
export async function runBtc(
  words: readonly [keyof BtcModule, ...string[]],
  readerSets: FakeReader[][],
  typed: readonly string[] = [],
  fakes: RandomRunFakes = {},
): Promise<Run> {
  return await runGuarded(btcRoute, ['btc', ...words], { readerSets, typed, fakes });
}
