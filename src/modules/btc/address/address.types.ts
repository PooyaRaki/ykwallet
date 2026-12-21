import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import type { YubiKeyModule } from '#src/core/yubikey/yubikey.types.ts';
import type { CommandIo, PromptContext } from '#src/core/terminal/terminal.types.ts';
import type { ArgumentsCheck, CommandHandler } from '#src/core/router/router.types.ts';

/** What `ykwallet btc address` is built from: the streams and signals, the YubiKey and config modules, randomness. */
export interface BtcAddressModuleDependencies extends CommandIo {
  /** Finds, chooses and opens YubiKeys. */
  readonly yubiKey: YubiKeyModule;
  /** The configuration, for the Bitcoin network. */
  readonly config: ConfigModule<PromptContext>;
  /** Source of the random challenge (`node:crypto` randomBytes in production). */
  readonly random: RandomBytes;
}

/** The `btc address` module: its command, as its route registers it. */
export interface BtcAddressModule {
  /** Runs the command with the arguments after its path. */
  readonly run: CommandHandler;
  /** Validates those arguments without running the command. */
  readonly check: ArgumentsCheck;
}
