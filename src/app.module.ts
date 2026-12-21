// The root module, as Nest's AppModule: it composes the app and holds no logic of its own. Infrastructure modules are
// built first, then each feature module receives what it needs, then the CLI routes to them.
import type { AppRuntime } from '#src/app.types.ts';
import { createAppRoutes } from '#src/app.route.ts';
import type { CliModule } from '#src/cli/cli.types.ts';
import { createCliModule } from '#src/cli/cli.module.ts';
import type { Route } from '#src/core/router/router.types.ts';
import { createPcscModule } from '#src/core/pcsc/pcsc.module.ts';
import { createHelpModule } from '#src/modules/help/help.module.ts';
import { createModeModule } from '#src/modules/mode/mode.module.ts';
import { createSafeModule } from '#src/modules/safe/safe.module.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { createSetupModule } from '#src/modules/setup/setup.module.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import { createAddressModule } from '#src/modules/address/address.module.ts';
import { createVersionModule } from '#src/modules/version/version.module.ts';
import { DEFAULT_READER_TIMING } from '#src/core/yubikey/yubikey.constants.ts';
import { createConfigCommandsModule } from '#src/modules/config/config.module.ts';

/**
 * Builds the whole app from the process runtime.
 *
 * @param {AppRuntime} runtime - The process streams and signals, `package.json`, the Node.js version, randomness, the
 * clock, where the configuration comes from, and the network.
 *
 * @returns {CliModule} The `ykwallet` command line, ready to run.
 * @throws {Error} If `package.json` or the Node.js version is malformed.
 */
export function createAppModule(runtime: AppRuntime): CliModule {
  const { terminal, stdout, stderr, signals, random, now, http } = runtime;
  const io = { terminal, stdout, stderr, signals };
  const pcsc = createPcscModule();
  const yubiKey = createYubiKeyModule({ createPcscContext: pcsc.createContext, timing: DEFAULT_READER_TIMING });
  const config = createConfigModule(runtime.configSources, yubiKey.configKeyStore(io), random);
  // Help describes the tree it belongs to, so it reads the routes when it runs, once they exist.
  const help = createHelpModule({ stdout, stderr, routes: (): readonly Route[] => routes });
  const routes = createAppRoutes({
    setup: createSetupModule({ ...io, yubiKey, random, now, config }),
    mode: createModeModule({ stdout, stderr, config }),
    config: createConfigCommandsModule({ ...io, config }),
    address: createAddressModule({ ...io, yubiKey, random }),
    safe: createSafeModule({ ...io, yubiKey, config, http }),
    help,
    version: createVersionModule({ stdout, stderr, packageJson: runtime.packageJson }),
  });
  const { packageJson, nodeVersion } = runtime;
  return createCliModule({ packageJson, nodeVersion, stderr, routes, config });
}
