import type { OptionTypes } from '#src/core/router/router.types.ts';

/** The shells with a completion script. */
export const SHELL = { ZSH: 'zsh', BASH: 'bash' } as const;

/**
 * Where each shell's script sits in `dist/`. bash-completion finds a completion next to the command's `bin` folder by
 * exactly this path; zsh finds one only by the name `_<command>`.
 */
export const COMPLETION_FILE = {
  zsh: 'share/zsh/site-functions/_ykwallet',
  bash: 'share/bash-completion/completions/ykwallet',
} as const;

/** The folder of the built files, inside the package. */
export const BUILD_FOLDER = 'dist';

/** The path that reaches `ykwallet completion install`, for the `--help` hint of an argument error. */
export const COMPLETION_INSTALL_PATH: readonly string[] = ['completion', 'install'];

/** The options `ykwallet completion install` declares: none. */
export const COMPLETION_INSTALL_OPTIONS: OptionTypes = {};

/** The environment variable that names the user's shell. */
export const SHELL_VARIABLE = 'SHELL';

/** The environment variable that names the folder of zsh's startup files; the home directory when unset. */
export const ZSH_FOLDER_VARIABLE = 'ZDOTDIR';

/** The startup file zsh reads in every terminal. */
export const ZSH_STARTUP_FILE = '.zshrc';

/** The startup file bash reads in a terminal, except on macOS. */
export const BASH_STARTUP_FILE = '.bashrc';

/**
 * The startup files bash reads on macOS, where every terminal is a login shell: only the first one that exists. When
 * none does, the first is created.
 */
export const BASH_LOGIN_FILES = ['.bash_profile', '.bash_login', '.profile'] as const;

/** `process.platform` on macOS. */
export const MACOS_PLATFORM = 'darwin';

/** `process.platform` on Windows, which has neither shell. */
export const WINDOWS_PLATFORM = 'win32';
