import { completionRoutes } from '#src/completion/completion-routes.ts';
import { completionScript } from '#src/completion/completion-script.ts';
import type { CompletionFile } from '#src/completion/completion.types.ts';
import { SHELL, COMPLETION_FILE_NAME } from '#src/completion/completion.constants.ts';

/**
 * Generates the completion scripts the package ships, one for each shell.
 *
 * @returns {CompletionFile[]} The files, for the build to write into `dist/`.
 */
export function completionFiles(): CompletionFile[] {
  const routes = completionRoutes();
  return Object.values(SHELL).map((shell) => ({
    shell,
    name: COMPLETION_FILE_NAME[shell],
    source: completionScript(shell, routes),
  }));
}
