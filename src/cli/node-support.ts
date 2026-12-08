import { CLI_MESSAGES } from '#src/cli/cli.messages.ts';
import type { NodeVersions } from '#src/cli/cli.types.ts';
import { reportFailure } from '#src/core/terminal/report-failure.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import { formatVersion, isVersionOlderThan } from '#src/shared/version/version.ts';

/**
 * Refuses a Node.js older than the package supports, with one `Error:` line on stderr. The entry point calls it first,
 * before it parses any argument.
 *
 * @param {NodeVersions} node - The running Node.js and the oldest supported one.
 * @param {TextOutput} stderr - Where the error goes.
 *
 * @returns {number | undefined} 1 when the running Node.js is too old, `undefined` when it is supported.
 */
export function refuseUnsupportedNode(node: NodeVersions, stderr: TextOutput): number | undefined {
  if (!isVersionOlderThan(node.current, node.minimum)) {
    return undefined;
  }
  return reportFailure(
    new Error(CLI_MESSAGES.nodeTooOld(formatVersion(node.current), formatVersion(node.minimum))),
    stderr,
  );
}
