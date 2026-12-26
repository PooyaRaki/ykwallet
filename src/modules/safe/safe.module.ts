import type { PushModule } from '#src/modules/safe/push/push.types.ts';
import type { SignModule } from '#src/modules/safe/sign/sign.types.ts';
import type { FetchModule } from '#src/modules/safe/fetch/fetch.types.ts';
import type { SafeModule, SafeModuleDependencies } from '#src/modules/safe/safe.types.ts';

/**
 * Builds the Safe module, as a Nest module lazy-loads its sub-modules: the fetch, sign and push commands, each loaded
 * only when it runs.
 *
 * @param {SafeModuleDependencies} deps - Stdout and the network.
 *
 * @returns {SafeModule} The loaders of the three commands.
 */
export function createSafeModule(deps: SafeModuleDependencies): SafeModule {
  return {
    fetch: async (): Promise<FetchModule> =>
      (await import('#src/modules/safe/fetch/fetch.module.ts')).createFetchModule(deps),
    sign: async (): Promise<SignModule> =>
      (await import('#src/modules/safe/sign/sign.module.ts')).createSignModule(deps),
    push: async (): Promise<PushModule> =>
      (await import('#src/modules/safe/push/push.module.ts')).createPushModule(deps),
  };
}
