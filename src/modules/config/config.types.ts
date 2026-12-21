import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { CommandIo, PromptContext } from '#src/core/terminal/terminal.types.ts';
import type { ArgumentsCheck, CommandHandler } from '#src/core/router/router.types.ts';

/** What the `ykwallet config` commands are built from: the terminal, the streams, the signals and the configuration. */
export interface ConfigCommandsDependencies extends CommandIo {
  /** The configuration they encrypt, decrypt or store the API key in. */
  readonly config: ConfigModule<PromptContext>;
}

/** One `ykwallet config` command, as its route registers it. */
export interface ConfigCommand {
  /** Runs the command with the arguments after its name. */
  readonly run: CommandHandler;
  /** Validates those arguments without running the command. */
  readonly check: ArgumentsCheck;
}

/** The `ykwallet config` module: its three commands. */
export interface ConfigCommandsModule {
  /** `config encrypt`: the configuration encrypted with a new key on a YubiKey. */
  readonly encrypt: ConfigCommand;
  /** `config decrypt`: the configuration written back as plain JSON. */
  readonly decrypt: ConfigCommand;
  /** `config api-key`: the Safe API key stored in the encrypted configuration. */
  readonly apiKey: ConfigCommand;
}
