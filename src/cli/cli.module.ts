import { runCli } from '#src/cli/cli-router.ts';
import { findHelpRoute } from '#src/cli/help-route.ts';
import { refuseUnsupportedNode } from '#src/cli/node-support.ts';
import type { CliModule, CliModuleDependencies } from '#src/cli/cli.types.ts';
import { parseVersion, parseNodeEngine } from '#src/shared/version/parse-version.ts';

/**
 * Builds the CLI module: the router over the route tree, behind the check that refuses a Node.js older than
 * `engines.node` before anything else runs. The configuration's sealed copy is destroyed when the command ends.
 *
 * @param {CliModuleDependencies} deps - The `package.json`, the running Node.js, stderr, the top-level routes and what to
 * clean up.
 *
 * @returns {CliModule} The command line, ready to run.
 * @throws {Error} If `engines.node` or the Node.js version is malformed, or no route is the help
 * route.
 */
export function createCliModule(deps: CliModuleDependencies): CliModule {
  const { stderr, routes, cleanUp } = deps;
  const node = { current: parseVersion(deps.nodeVersion), minimum: parseNodeEngine(deps.packageJson.engines.node) };
  findHelpRoute(routes);
  return {
    run: async (args: readonly string[]): Promise<number> => {
      try {
        return refuseUnsupportedNode(node, stderr) ?? (await runCli({ args, stderr, routes }));
      } finally {
        cleanUp();
      }
    },
  };
}
