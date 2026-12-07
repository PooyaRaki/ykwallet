/**
 * Rank of each layer, lowest first. A file may import from its own layer or from a layer of lower rank, never from a
 * higher one. The two features share a rank, so neither may import the other. A new top folder under `src/` needs a
 * rank here before the layer test passes.
 */
export const LAYER_RANK: ReadonlyMap<string, number> = new Map([
  ['shared', 0],
  ['protocol', 1],
  ['device', 2],
  ['terminal', 3],
  ['features/common', 4],
  ['features/setup', 5],
  ['features/sign', 5],
  ['features/address', 5],
  ['bin', 6],
  ['testing', 7],
]);

/** The path after `#src/` in an import of a project module (the match itself, without the quotes). */
export const SOURCE_IMPORT_PATTERN = /(?<=from '#src\/)[^']+(?=')/gu;
