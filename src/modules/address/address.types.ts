import type { AddressWallet } from '#src/core/wallet/wallet.types.ts';
import type { ContextCommand } from '#src/core/router/router.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';

/** What the address module is built from: stdout and randomness. */
export interface AddressModuleDependencies {
  /** Where the proven addresses are printed. */
  readonly stdout: TextOutput;
  /** Source of the random challenges (`node:crypto` randomBytes in production). */
  readonly random: RandomBytes;
}

/** The `address` module: its command. */
export type AddressModule = ContextCommand<AddressWallet>;
