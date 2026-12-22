import type { Hex } from 'viem';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { YubiKeyModule } from '#src/core/yubikey/yubikey.types.ts';
import type { TransactionRequest } from '#src/modules/safe/api/api.types.ts';
import type { CommandIo, PromptContext } from '#src/core/terminal/terminal.types.ts';
import type { ArgumentsCheck, CommandHandler } from '#src/core/router/router.types.ts';

/** Where the transaction to sign comes from. */
export type TransactionSource =
  /** The transaction JSON, given on the command line. */
  | { readonly kind: 'json'; readonly json: string }
  /** A pending transaction, fetched from the chain's Transaction Service by its hash. */
  | { readonly kind: 'service'; readonly request: TransactionRequest }
  /** No transaction on the command line: the user is asked how to give it. */
  | { readonly kind: 'ask' };

/** Validated command-line arguments. */
export interface CliArguments {
  /** The Safe transaction to verify and sign. */
  readonly source: TransactionSource;
  /** Pins the signing key to this address, if given. */
  readonly signer: Hex | undefined;
  /** Allow signing with firmware older than 5.7.0 (EUCLEAK); every other policy gap is still refused. */
  readonly acceptOldFirmware: boolean;
}

/** A signed transaction. */
export interface SignedTransaction {
  /** The safeTxHash computed locally from the transaction. */
  readonly safeTxHash: Hex;
  /** The 65-byte Safe owner signature over it. */
  readonly signature: Hex;
}

/**
 * What the sign module is built from: the process streams and signals, the YubiKey module, and the configuration and
 * network, used only to fetch a transaction by its hash and to push the signature when the user says so.
 */
export interface SignModuleDependencies extends CommandIo {
  /** Finds, chooses and opens YubiKeys. */
  readonly yubiKey: YubiKeyModule;
  /** Where the Safe services are, and the API key. */
  readonly config: ConfigModule<PromptContext>;
  readonly http: HttpFetch;
}

/** The `sign` module: its command, as its route registers it. */
export interface SignModule {
  /** Runs the command with the arguments after its path. */
  readonly run: CommandHandler;
  /** Validates those arguments without running the command. */
  readonly check: ArgumentsCheck;
}
