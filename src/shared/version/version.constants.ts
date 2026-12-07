/** A `major.minor.patch` version, optionally followed by a pre-release part (`26.13.1`, `27.0.0-pre`). */
export const VERSION_PATTERN = /^(?<major>\d+)\.(?<minor>\d+)\.(?<patch>\d+)(?:-[0-9A-Za-z.-]+)?$/u;
