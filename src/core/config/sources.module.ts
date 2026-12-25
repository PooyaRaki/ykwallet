import { PRIVATE_MODE, API_KEY_VARIABLE } from '#src/core/config/config.constants.ts';
import type {
  ConfigFiles,
  FileSystem,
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
    writeText: (path: string, text: string): Promise<void> =>
      fileSystem.writeFile(path, text, { encoding: 'utf8', mode: PRIVATE_MODE.FILE }),
    rename: (from: string, to: string): Promise<void> => fileSystem.rename(from, to),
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
export function createConfigSources(deps: SourcesModuleDependencies): ConfigSources {
  const environment = { ...deps.environment };
  Reflect.deleteProperty(deps.environment, API_KEY_VARIABLE);
  return { environment, homeDirectory: deps.homeDirectory, files: privateFiles(deps.fileSystem) };
}
