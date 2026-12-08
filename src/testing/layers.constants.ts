/**
 * Rank of each layer, lowest first. A file may import from its own layer or from a layer of lower rank, never from a
 * higher one. Layers of the same rank cannot import each other: the feature modules never see one another, nor do the
 * core folders that share a rank. `app` holds the files at the root of `src/` (`main.ts`, `app.module.ts`). A new
 * folder under `src/`, `src/core/` or `src/modules/` needs a rank here before the layer test passes.
 */
export const LAYER_RANK: ReadonlyMap<string, number> = new Map([
  ['shared', 0],
  ['core/apdu', 1],
  ['core/crypto', 1],
  ['core/pcsc', 1],
  ['core/terminal', 1],
  ['core/openpgp', 2],
  ['core/card', 3],
  ['core/yubikey', 4],
  ['modules/setup', 5],
  ['modules/sign', 5],
  ['modules/address', 5],
  ['cli', 6],
  ['app', 7],
  ['testing', 8],
]);

/** The folders under `src/` whose subfolders are layers of their own (`core/yubikey`, `modules/sign`). */
export const GROUP_FOLDERS: ReadonlySet<string> = new Set(['core', 'modules']);

/**
 * The libraries: layers of stateless functions that take their dependencies as parameters, so any higher layer may
 * import any of their files (Nest keeps such helpers in plain files, not modules). Every other layer is a module,
 * reached from outside only through its public face. The test helpers are open too: only tests import them.
 */
export const OPEN_LAYERS: ReadonlySet<string> = new Set([
  'shared',
  'core/apdu',
  'core/crypto',
  'core/terminal',
  'core/openpgp',
  'core/card',
  'testing',
]);

/**
 * The public face of a module: its `<name>.module.ts` factory, and its types, constants, schemas and text, which carry
 * no logic of their own. Another layer may import only these files of a module.
 */
export const PUBLIC_FILE_PATTERN = /\.(?:module|types|constants|schemas|messages)\.ts$/u;

/** The path after `#src/` in an import of a project module (the match itself, without the quotes). */
export const SOURCE_IMPORT_PATTERN = /(?<=from '#src\/)[^']+(?=')/gu;
