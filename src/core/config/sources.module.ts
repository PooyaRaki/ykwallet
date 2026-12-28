import { PRIVATE_MODE, API_KEY_VARIABLE, CONFIG_HOME_VARIABLE } from '#src/core/config/config.constants.ts';
import type {
  FileSystem,
  ConfigFiles,
  ConfigSources,
  SourcesModuleDependencies,
} from '#src/core/config/config.types.ts';

/**
 * The configuration's file functions: the files and folders they create can be read by their owner only.
 *
 * @param {FileSystem} fileSystem - Reads and writes files.
 *
 * @returns {ConfigFiles} The functions.
 */
function privateFiles(fileSystem: FileSystem): ConfigFiles {
  return {
    readText: (path: string): Promise<string> => fileSystem.readFile(path, 'utf8'),
    writeText: async (path: string, text: string): Promise<void> => {
      // The mode counts only for a new file, so an old one goes first. The text is on the disk before this returns
      // (`flush`): the card gets the file's key right after, and the old key is gone then.
      await fileSystem.rm(path, { force: true });
      await fileSystem.writeFile(path, text, { encoding: 'utf8', mode: PRIVATE_MODE.FILE, flag: 'wx', flush: true });
    },
    rename: (from: string, to: string): Promise<void> => fileSystem.rename(from, to),
    remove: (path: string): Promise<void> => fileSystem.rm(path, { force: true }),
    makeDirectory: async (path: string): Promise<void> => {
      await fileSystem.mkdir(path, { recursive: true, mode: PRIVATE_MODE.FOLDER });
    },
  };
}

/**
 * Builds the configuration's sources from the process. The app gets a copy of the environment, and the API key leaves
 * the original, so child processes (npm) do not inherit it. `src/main.ts` calls this before any text is picked: nothing
 * it imports may import a messages file.
 *
 * @param {SourcesModuleDependencies} deps - The process environment, which loses the API key, the home directory and
 * the file system.
 *
 * @returns {ConfigSources} The environment with the API key, the home directory and the files.
 */
export function createSourcesModule(deps: SourcesModuleDependencies): ConfigSources {
  const { [API_KEY_VARIABLE]: apiKey, [CONFIG_HOME_VARIABLE]: configHome } = deps.environment;
  // Windows finds a variable in any letter case, but only in the original: a copy would miss `ykwallet_api_key`.
  const environment = { ...deps.environment, [API_KEY_VARIABLE]: apiKey, [CONFIG_HOME_VARIABLE]: configHome };
  Reflect.deleteProperty(deps.environment, API_KEY_VARIABLE);
  return { environment, homeDirectory: deps.homeDirectory, files: privateFiles(deps.fileSystem) };
}
