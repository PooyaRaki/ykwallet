import type { CommandIo } from '#src/core/terminal/terminal.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import type { YubiKeyModule } from '#src/core/yubikey/yubikey.types.ts';
import type { ArgumentsCheck, CommandHandler } from '#src/core/router/router.types.ts';

/** What the address module is built from: the process streams and signals, the YubiKey module and randomness. */
export interface AddressModuleDependencies extends CommandIo {
  /** Finds, chooses and opens YubiKeys. */
  readonly yubiKey: YubiKeyModule;
  /** Source of the random challenge (`node:crypto` randomBytes in production). */
  readonly random: RandomBytes;
}

/** The `address` module: its command, as its route registers it. */
export interface AddressModule {
  /** Runs the command with the arguments after its path. */
  readonly run: CommandHandler;
  /** Validates those arguments without running the command. */
  readonly check: ArgumentsCheck;
}
