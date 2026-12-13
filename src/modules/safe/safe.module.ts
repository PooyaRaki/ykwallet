import { createPushModule } from '#src/modules/safe/push/push.module.ts';
import { createSignModule } from '#src/modules/safe/sign/sign.module.ts';
import { createFetchModule } from '#src/modules/safe/fetch/fetch.module.ts';
import type { SafeModule, SafeModuleDependencies } from '#src/modules/safe/safe.types.ts';

/**
 * Builds the Safe module, as a Nest module imports its sub-modules: the fetch, sign and push commands, each given what
 * it needs.
 *
 * @param {SafeModuleDependencies} deps - The terminal and streams, the YubiKey and config modules, and the network.
 *
 * @returns {SafeModule} The three commands.
 */
export function createSafeModule(deps: SafeModuleDependencies): SafeModule {
  const { terminal, stdout, stderr, signals, yubiKey, config, http } = deps;
  const io = { terminal, stdout, stderr, signals };
  return {
    fetch: createFetchModule({ ...io, config, http }),
    sign: createSignModule({ ...io, yubiKey, config, http }),
    push: createPushModule({ ...io, config, http }),
  };
}
