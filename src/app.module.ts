// The root module, as Nest's AppModule: it composes the app and holds no logic of its own. Infrastructure modules are
// built first, then each feature module receives what it needs, then the CLI routes to them.
import type { AppRuntime } from '#src/app.types.ts';
import type { CliModule } from '#src/cli/cli.types.ts';
import { createCliModule } from '#src/cli/cli.module.ts';
import { createPcscModule } from '#src/core/pcsc/pcsc.module.ts';
import { createModeModule } from '#src/modules/mode/mode.module.ts';
import { createPushModule } from '#src/modules/push/push.module.ts';
import { createSignModule } from '#src/modules/sign/sign.module.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { createFetchModule } from '#src/modules/fetch/fetch.module.ts';
import { createSetupModule } from '#src/modules/setup/setup.module.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import { createAddressModule } from '#src/modules/address/address.module.ts';
import { DEFAULT_READER_TIMING } from '#src/core/yubikey/yubikey.constants.ts';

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
  const config = createConfigModule(runtime.configSources);
  const yubiKey = createYubiKeyModule({ createPcscContext: pcsc.createContext, timing: DEFAULT_READER_TIMING });
  return createCliModule({
    packageJson: runtime.packageJson,
    nodeVersion: runtime.nodeVersion,
    stdout,
    stderr,
    commands: [
      createSetupModule({ ...io, yubiKey, random, now }),
      createFetchModule({ ...io, config, http }),
      createSignModule({ ...io, yubiKey, config, http }),
      createPushModule({ ...io, config, http }),
      createAddressModule({ ...io, yubiKey, random }),
      createModeModule({ stdout, stderr, config }),
    ],
  });
}
