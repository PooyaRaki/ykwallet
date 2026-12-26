import { completionRoutes } from '#src/completion/completion-routes.ts';
import { completionScript } from '#src/completion/completion-script.ts';
import type { CompletionFile } from '#src/completion/completion.types.ts';
import { SHELL, COMPLETION_FILE } from '#src/modules/completion/completion.constants.ts';

/**
 * Generates the completion scripts the package ships, one for each shell.
 *
 * @returns {Promise<CompletionFile[]>} The files, for the build to write into `dist/`.
 */
export async function completionFiles(): Promise<CompletionFile[]> {
  const routes = completionRoutes();
  return await Promise.all(
    Object.values(SHELL).map(async (shell) => ({
      shell,
      name: COMPLETION_FILE[shell],
      source: await completionScript(shell, routes),
    })),
  );
}
