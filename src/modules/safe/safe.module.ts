import { createPushModule } from '#src/modules/safe/push/push.module.ts';
import { createSignModule } from '#src/modules/safe/sign/sign.module.ts';
import { createFetchModule } from '#src/modules/safe/fetch/fetch.module.ts';
import type { SafeModule, SafeModuleDependencies } from '#src/modules/safe/safe.types.ts';

/**
 * Builds the Safe module, as a Nest module imports its sub-modules: the fetch, sign and push commands.
 *
 * @param {SafeModuleDependencies} deps - Stdout, the configuration and the network.
 *
 * @returns {SafeModule} The three commands.
 */
export function createSafeModule(deps: SafeModuleDependencies): SafeModule {
  return { fetch: createFetchModule(deps), sign: createSignModule(deps), push: createPushModule(deps) };
}
