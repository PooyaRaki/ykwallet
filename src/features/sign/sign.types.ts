import type { Hex } from 'viem';
import type { RawTerminal } from '#src/terminal/raw-terminal.ts';
import type { AvailableYubiKey } from '#src/device/yubikey.types.ts';
import type { CliDependencies } from '#src/features/common/common.types.ts';
import type { SigningRequest } from '#src/features/sign/safe/safe.types.ts';

/** Validated command-line arguments. */
export interface CliArguments {
  /** The Safe transaction, as JSON text, to verify and sign. */
  readonly transactionJson: string;
  /** Pins the signing key to this address, if given. */
  readonly signer: Hex | undefined;
  /** Allow signing with firmware older than 5.7.0 (EUCLEAK); every other policy gap is still refused. */
  readonly acceptOldFirmware: boolean;
}

/** What the signing session needs. */
export interface SessionContext {
  readonly deps: CliDependencies;
  readonly terminal: RawTerminal;
  readonly key: AvailableYubiKey;
  readonly request: SigningRequest;
  readonly acceptOldFirmware: boolean;
}
