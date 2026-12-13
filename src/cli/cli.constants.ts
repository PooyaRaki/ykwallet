/** The arguments that ask for help, alone or after a command name. */
export const HELP_FLAGS: ReadonlySet<string> = new Set(['-h', '--help']);

/** The arguments that ask for the version. */
export const VERSION_FLAGS: ReadonlySet<string> = new Set(['-V', '--version']);

/** The word that asks for help as a command: `ykwallet help [command]`. */
export const HELP_COMMAND = 'help';

/** How `engines.node` in `package.json` must start: the oldest supported Node.js follows it. */
export const NODE_ENGINE_PREFIX = '>=';
