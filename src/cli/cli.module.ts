import { runCli } from '#src/cli/cli-router.ts';
import { refuseUnsupportedNode } from '#src/cli/node-support.ts';
import { versionSchema } from '#src/shared/version/version.schemas.ts';
import type { CliModule, CliModuleDependencies } from '#src/cli/cli.types.ts';
import { minimumNodeSchema, packageVersionSchema } from '#src/cli/cli.schemas.ts';

/**
 * Builds the CLI module: the router over the commands, behind the check that refuses a Node.js older than
 * `engines.node` before anything else runs.
 *
 * @param {CliModuleDependencies} deps - The `package.json`, the running Node.js, the outputs and the commands.
 *
 * @returns {CliModule} The command line, ready to run.
 * @throws {Error} If `package.json` has no semantic `version` or `engines.node`, or the Node.js version is malformed.
 */
export function createCliModule(deps: CliModuleDependencies): CliModule {
  const { stdout, stderr, commands } = deps;
  const node = { current: versionSchema.parse(deps.nodeVersion), minimum: minimumNodeSchema.parse(deps.packageJson) };
  const version = packageVersionSchema.parse(deps.packageJson);
  return {
    run: async (args: readonly string[]): Promise<number> =>
      refuseUnsupportedNode(node, stderr) ?? (await runCli({ args, version, stdout, stderr, commands })),
  };
}
