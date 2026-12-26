/** A `major.minor.patch` version: a YubiKey firmware or a Node.js release. */
export interface Version {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
}

/** What a run reads of this package's own `package.json`, which ships with the code. */
export interface PackageJson {
  /** The version, semantic. */
  readonly version: string;
  /** The supported Node.js, written `>=major.minor.patch`. */
  readonly engines: { readonly node: string };
}
