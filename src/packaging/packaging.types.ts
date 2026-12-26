/** A package on the npm registry, at one version. */
export interface PackageVersion {
  readonly name: string;
  readonly version: string;
}

/** An npm package whose code is in the bundle. */
export interface BundledPackage extends PackageVersion {
  /** Its license, as an SPDX identifier. */
  readonly license: string;
  /** The text of its license file. */
  readonly licenseText: string;
}
