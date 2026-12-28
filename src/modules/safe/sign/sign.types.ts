import type { Hex } from 'viem';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { ContextCommand } from '#src/core/router/router.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { SignerChoice, SigningWallet } from '#src/core/wallet/wallet.types.ts';
import type { HeldConfirmations, TransactionRequest } from '#src/modules/safe/api/api.types.ts';

/** Where the transaction to sign comes from. */
export type TransactionSource =
  /** The transaction JSON, given on the command line. */
  | { readonly kind: 'json'; readonly json: string }
  /** A pending transaction, fetched from the Queue Service by its hash. */
  | { readonly kind: 'service'; readonly request: TransactionRequest }
  /** No transaction on the command line: the user is asked how to give it. */
  | { readonly kind: 'ask' };

/** The transaction to sign, as it came from its source. */
export interface GivenTransaction {
  /** The transaction JSON, still to be validated. */
  readonly json: string;
  /** The signatures the Queue Service sent with it; `undefined` when the transaction did not come from there. */
  readonly held: HeldConfirmations | undefined;
}

/** What to look for an earlier signature with. */
export interface SignatureLookup extends Pick<GivenTransaction, 'held'> {
  /** The locally computed safeTxHash. */
  readonly hash: Hex;
}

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
  /** Whether the Queue Service already held the signature, so the card made no new one. */
  readonly isReused: boolean;
}

/**
 * What the sign module is built from: stdout, and the network, used only to fetch a transaction by its hash, to look for
 * a signature this key already gave, and to push the signature when the user says so.
 */
export interface SignModuleDependencies {
  /** Where the signature is printed. */
  readonly stdout: TextOutput;
  readonly http: HttpFetch;
}

/** The `sign` module: its command. */
export interface SignModule extends ContextCommand<SigningWallet> {
  /** Tells which wallets the arguments accept. */
  readonly choose: (args: readonly string[]) => SignerChoice;
}
