import { join, isAbsolute } from 'node:path';
import type { CompileCacheDependencies } from '#src/shared/process/process.types.ts';
import { CACHE_FOLDER, CACHE_HOME_VARIABLE, DEFAULT_CACHE_HOME } from '#src/shared/process/process.constants.ts';

/**
 * Makes Node keep the code it compiles in `ykwallet` in `$XDG_CACHE_HOME`, or in `~/.cache` when that is unset or not
 * an absolute path, so later runs start faster. Node runs what the folder holds, so it is one only the user can write
 * to, never Node's default in the shared temporary folder. Without the folder, ykwallet runs uncached.
 *
 * @param {CompileCacheDependencies} deps - The environment, the home directory, and how to create the folder and turn
 * the cache on.
 */
export async function startCompileCache(deps: CompileCacheDependencies): Promise<void> {
  const { [CACHE_HOME_VARIABLE]: cacheHome } = deps.environment;
  const home =
    cacheHome !== undefined && isAbsolute(cacheHome) ? cacheHome : join(deps.homeDirectory, DEFAULT_CACHE_HOME);
  const folder = join(home, CACHE_FOLDER);
  try {
    await deps.makePrivateFolder(folder);
  } catch {
    return;
  }
  deps.enable(folder);
}
