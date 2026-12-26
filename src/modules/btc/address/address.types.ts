import type { BitcoinAccess } from '#src/core/guard/guard.types.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { GuardedCommand } from '#src/core/router/router.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';

/** What `ykwallet btc address` is built from: stdout, the configuration and randomness. */
export interface BtcAddressModuleDependencies {
  /** Where the proven address is printed. */
  readonly stdout: TextOutput;
  /** The configuration, for the Bitcoin network. */
  readonly config: ConfigModule;
  /** Source of the random challenge (`node:crypto` randomBytes in production). */
  readonly random: RandomBytes;
}

/** The `btc address` module: its command, run with a YubiKey the PIN guard unlocked. */
export type BtcAddressModule = GuardedCommand<BitcoinAccess>;
