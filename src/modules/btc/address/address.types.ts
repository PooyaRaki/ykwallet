import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import type { ContextCommand } from '#src/core/router/router.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';

/** What `ykwallet btc address` is built from: stdout and randomness. */
export interface BtcAddressModuleDependencies {
  /** Where the proven address is printed. */
  readonly stdout: TextOutput;
  /** Source of the random challenge (`node:crypto` randomBytes in production). */
  readonly random: RandomBytes;
}

/** The `btc address` module: its command. */
export type BtcAddressModule = ContextCommand<BitcoinWallet>;
