import type { Hex } from 'viem';
import type { CommandIo } from '#src/core/terminal/terminal.types.ts';
import type { YubiKeyModule } from '#src/core/yubikey/yubikey.types.ts';

/** Validated command-line arguments. */
export interface CliArguments {
  /** The Safe transaction, as JSON text, to verify and sign. */
  readonly transactionJson: string;
  /** Pins the signing key to this address, if given. */
  readonly signer: Hex | undefined;
  /** Allow signing with firmware older than 5.7.0 (EUCLEAK); every other policy gap is still refused. */
  readonly acceptOldFirmware: boolean;
}

/** What the sign module is built from: the process streams and signals, and the YubiKey module. */
export interface SignModuleDependencies extends CommandIo {
  /** Finds, chooses and opens YubiKeys. */
  readonly yubiKey: YubiKeyModule;
}
