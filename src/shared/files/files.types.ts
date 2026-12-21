/** Reads a file as UTF-8 text; rejects with `code` `ENOENT` when there is no such file. */
export type ReadText = (path: string) => Promise<string>;
