// The root module, as Nest's AppModule: it composes the app and holds no logic of its own. It is all that loads before
// the command is known, so it imports no feature module, guard or card code: it gives each a loader (`import()`), which
// runs only for the command that needs it. `src/startup.test.ts` checks that.
import { once } from '#src/shared/async/once.ts';
import { createAppRoutes } from '#src/app.route.ts';
import type { CliModule } from '#src/cli/cli.types.ts';
import { createCliModule } from '#src/cli/cli.module.ts';
import type { BtcModule } from '#src/modules/btc/btc.types.ts';
import type { GuardModule } from '#src/core/guard/guard.types.ts';
import type { HelpModule } from '#src/modules/help/help.types.ts';
import type { SafeModule } from '#src/modules/safe/safe.types.ts';
import type { RouteEntry } from '#src/core/router/router.types.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { SetupModule } from '#src/modules/setup/setup.types.ts';
import type { UpdateModule } from '#src/modules/update/update.types.ts';
import type { YubiKeyModule } from '#src/core/yubikey/yubikey.types.ts';
import type { AddressModule } from '#src/modules/address/address.types.ts';
import type { VersionModule } from '#src/modules/version/version.types.ts';
import type { ConfigCommandsModule } from '#src/modules/config/config.types.ts';
import type { AppModules, AppRuntime, AppInfrastructure } from '#src/app.types.ts';
import type { CompletionModule } from '#src/modules/completion/completion.types.ts';

/**
 * Prepares the modules under the commands that use a card. Each is built once, so a whole run shares one YubiKey module
 * and one sealed copy of the settings.
 *
 * @param {AppRuntime} runtime - The process streams and signals, randomness and where the configuration comes from.
 *
 * @returns {AppInfrastructure} Their loaders, and what cleans up after the ones that were loaded.
 */
function createInfrastructure(runtime: AppRuntime): AppInfrastructure {
  const { terminal, stdout, stderr, signals } = runtime;
  const cleanUps: (() => void)[] = [];
  const yubiKey = once(async (): Promise<YubiKeyModule> => {
    const [pcsc, constants, module] = await Promise.all([
      import('#src/core/pcsc/pcsc.module.ts'),
      import('#src/core/yubikey/yubikey.constants.ts'),
      import('#src/core/yubikey/yubikey.module.ts'),
    ]);
    const { createContext } = pcsc.createPcscModule();
    return module.createYubiKeyModule({ createPcscContext: createContext, timing: constants.DEFAULT_READER_TIMING });
  });
  const config = once(async (): Promise<ConfigModule> => {
    const module = (await import('#src/core/config/config.module.ts')).createConfigModule(
      runtime.configSources,
      runtime.random,
    );
    cleanUps.push(module.destroy);
    return module;
  });
  const guards = once(async (): Promise<GuardModule> => {
    const [module, yubiKeyModule, configModule] = await Promise.all([
      import('#src/core/guard/guard.module.ts'),
      yubiKey(),
      config(),
    ]);
    const io = { terminal, stdout, stderr, signals };
    return module.createGuardModule({ ...io, yubiKey: yubiKeyModule, config: configModule });
  });
  return {
    yubiKey,
    config,
    guards,
    cleanUp: (): void => {
      for (const cleanUp of cleanUps) {
        cleanUp();
      }
    },
  };
}

/**
 * Gives each feature module its loader, which builds it with what it needs.
 *
 * @param {AppRuntime} runtime - What the modules take from the process.
 * @param {AppInfrastructure} infrastructure - The modules under the commands that use a card.
 * @param {() => readonly RouteEntry[]} routes - The route tree, which help describes.
 *
 * @returns {AppModules} The loaders.
 */
function createModules(
  runtime: AppRuntime,
  infrastructure: AppInfrastructure,
  routes: () => readonly RouteEntry[],
): AppModules {
  const { terminal, stdout, stderr, signals, random, now, http, packageJson, packageFolder } = runtime;
  const { homeDirectory, files, environment } = runtime.configSources;
  const io = { terminal, stdout, stderr, signals };
  return {
    setup: async (): Promise<SetupModule> => {
      const [module, yubiKey, config] = await Promise.all([
        import('#src/modules/setup/setup.module.ts'),
        infrastructure.yubiKey(),
        infrastructure.config(),
      ]);
      return module.createSetupModule({ ...io, yubiKey, config, random, now });
    },
    config: async (): Promise<ConfigCommandsModule> =>
      (await import('#src/modules/config/config.module.ts')).createConfigCommandsModule({ stdout }),
    update: async (): Promise<UpdateModule> => {
      const [module, npm] = await Promise.all([
        import('#src/modules/update/update.module.ts'),
        import('#src/core/npm/npm.module.ts'),
      ]);
      return module.createUpdateModule({
        ...io,
        http,
        npm: npm.createNpmModule({ ...runtime, homeDirectory }),
        now,
        nodeVersion: runtime.nodeVersion,
        packageJson,
        packageFolder,
        readText: files.readText,
      });
    },
    completion: async (): Promise<CompletionModule> =>
      (await import('#src/modules/completion/completion.module.ts')).createCompletionModule({
        ...io,
        environment,
        homeDirectory,
        packageFolder,
        platform: runtime.platform,
        readText: files.readText,
        appendText: runtime.appendText,
      }),
    address: async (): Promise<AddressModule> =>
      (await import('#src/modules/address/address.module.ts')).createAddressModule({ stdout, random }),
    safe: async (): Promise<SafeModule> =>
      (await import('#src/modules/safe/safe.module.ts')).createSafeModule({ stdout, http }),
    btc: async (): Promise<BtcModule> =>
      (await import('#src/modules/btc/btc.module.ts')).createBtcModule({ stdout, http, random }),
    help: async (): Promise<HelpModule> =>
      (await import('#src/modules/help/help.module.ts')).createHelpModule({ stdout, stderr, routes }),
    version: async (): Promise<VersionModule> =>
      (await import('#src/modules/version/version.module.ts')).createVersionModule({ stdout, stderr, packageJson }),
  };
}

/**
 * Builds the app from the process runtime. No command is loaded until {@link CliModule.run} knows which one runs.
 *
 * @param {AppRuntime} runtime - The process streams and signals, `package.json`, the Node.js version, randomness, the
 * clock, where the configuration comes from, the network, this copy's folder, how to run a program, and how
 * to add to a file.
 *
 * @returns {CliModule} The `ykwallet` command line, ready to run.
 * @throws {Error} If `engines.node` in `package.json` or the Node.js version is malformed.
 */
export function createAppModule(runtime: AppRuntime): CliModule {
  const { stderr, packageJson, nodeVersion } = runtime;
  const infrastructure = createInfrastructure(runtime);
  // Help describes the tree it belongs to, so it reads the routes when it runs, once they exist.
  const modules = createModules(runtime, infrastructure, (): readonly RouteEntry[] => routes);
  const routes = createAppRoutes(modules, infrastructure.guards);
  return createCliModule({ packageJson, nodeVersion, stderr, routes, cleanUp: infrastructure.cleanUp });
}
