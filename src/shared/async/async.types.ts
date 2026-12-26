/** Loads something the first time it is needed, usually with `import()`. */
export type Loader<T> = () => Promise<T>;
