import type { RunProgram } from '#src/shared/process/process.types.ts';

/** What the npm module needs. */
export interface NpmModuleDependencies {
  readonly runProgram: RunProgram;
  /** The operating system, as `process.platform` names it. */
  readonly platform: string;
  /** Where npm runs, so nothing in the current folder can stand in for it or change its settings. */
  readonly homeDirectory: string;
  /** Resolves every link in a path. */
  readonly realPath: (path: string) => Promise<string>;
}

/** The npm module: this package's global install. */
export interface NpmModule {
  /** Tells whether the package in this folder is the one `npm install --global` manages. */
  readonly isGlobalInstall: (packageFolder: string) => Promise<boolean>;
  /** Installs exactly this `major.minor.patch` version globally; npm's output goes to stderr. */
  readonly installGlobal: (version: string) => Promise<void>;
  /** The command line {@link NpmModule.installGlobal} runs, for the user to run by hand. */
  readonly installCommand: (version: string) => string;
}
