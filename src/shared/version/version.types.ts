/** A `major.minor.patch` version: a YubiKey firmware or a Node.js release. */
export interface Version {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
}
