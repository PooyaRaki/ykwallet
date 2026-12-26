import { loaderOf } from '#src/testing/loader-of.ts';
import type { Run } from '#src/testing/testing.types.ts';
import { runGuarded } from '#src/testing/guarded-run.ts';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import { createAddressRoute } from '#src/modules/address/address.route.ts';
import { createAddressModule } from '#src/modules/address/address.module.ts';
import type { GuardedApp, RandomRunFakes } from '#src/testing/run-fakes.types.ts';

/**
 * Builds the route of `address` as the app does.
 *
 * @param {GuardedApp} app - The guards, stdout and randomness.
 *
 * @returns {CommandRoute} The guarded route.
 */
function addressRoute({ guards, stdout, random }: GuardedApp): CommandRoute {
  return createAddressRoute(loaderOf(createAddressModule({ stdout, random })), loaderOf(guards.proof));
}

/**
 * Runs `ykwallet address` with fakes, through its route and the real PIN guard; the terminal's screen is stderr.
 *
 * @param {readonly string[]} args - The command-line arguments after `address`.
 * @param {FakeReader[][]} readerSets - Readers per PC/SC context: the first for discovery, the second for the session.
 * @param {readonly string[]} [typed] - Keystrokes for each prompt, in order.
 * @param {RandomRunFakes} [fakes] - Signals, terminal and random source to use instead of fresh ones (faker bytes).
 *
 * @returns {Promise<Run>} The exit code, both outputs, and the fakes for further checks.
 */
export async function runAddress(
  args: readonly string[],
  readerSets: FakeReader[][],
  typed: readonly string[] = [],
  fakes: RandomRunFakes = {},
): Promise<Run> {
  return await runGuarded(addressRoute, ['address', ...args], { readerSets, typed, fakes });
}
