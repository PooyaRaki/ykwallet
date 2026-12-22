import { runCli } from '#src/cli/cli-router.ts';
import { findHelpRoute } from '#src/cli/help-route.ts';
import { refuseUnsupportedNode } from '#src/cli/node-support.ts';
import { versionSchema } from '#src/shared/version/version.schemas.ts';
import type { CliModule, CliModuleDependencies } from '#src/cli/cli.types.ts';
import { minimumNodeSchema } from '#src/shared/version/node-engine.schemas.ts';

/**
 * Builds the CLI module: the router over the route tree, behind the check that refuses a Node.js older than
 * `engines.node` before anything else runs, and the check that refuses a command in the mode it does not run in. The
 * configuration's sealed copy is destroyed when the command ends.
 *
 * @param {CliModuleDependencies} deps - The `package.json`, the running Node.js, stderr, the top-level routes and the
 * configuration.
 *
 * @returns {CliModule} The command line, ready to run.
 * @throws {Error} If `package.json` has no `engines.node`, the Node.js version is malformed, or no route is the help
 * route.
 */
export function createCliModule(deps: CliModuleDependencies): CliModule {
  const { stderr, routes, config } = deps;
  const node = { current: versionSchema.parse(deps.nodeVersion), minimum: minimumNodeSchema.parse(deps.packageJson) };
  findHelpRoute(routes);
  return {
    run: async (args: readonly string[]): Promise<number> => {
      try {
        return refuseUnsupportedNode(node, stderr) ?? (await runCli({ args, stderr, routes, config }));
      } finally {
        // The decrypted configuration is kept sealed for the run only.
        config.destroy();
      }
    },
  };
}
