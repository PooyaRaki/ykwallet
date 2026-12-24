/** One output of a transaction that the wallet's address can spend, as the Esplora server lists it. */
export interface UnspentOutput {
  /** The id of the transaction that made it: 64 lower-case hex digits, as block explorers show it. */
  readonly txid: string;
  /** Its index among that transaction's outputs. */
  readonly vout: number;
  /** Its value, in satoshis. */
  readonly value: bigint;
  /** Whether its transaction is in a block; only confirmed outputs are spent. */
  readonly confirmed: boolean;
}

/** A decoded transaction that made an output of the wallet, with its id computed here. */
export interface FundingTransaction {
  /** Its id, as block explorers show it. */
  readonly txid: string;
  /** Its outputs, in order: the satoshis and the script of each. */
  readonly outputs: readonly { readonly amount: bigint; readonly script: Uint8Array }[];
}

/** What a payment needs to be planned. */
export interface SpendRequest {
  /** Every output the address holds; the unconfirmed ones are left alone. */
  readonly outputs: readonly UnspentOutput[];
  /** The satoshis to send, or `max` to send everything confirmed minus the fee. */
  readonly amount: bigint | 'max';
  /** The fee rate, in satoshis per virtual byte (at least 1). */
  readonly feeRate: number;
  /** The output script of the recipient. */
  readonly recipientScript: Uint8Array;
  /** The output script the change goes back to (the wallet's own address). */
  readonly changeScript: Uint8Array;
}

/** A planned payment: which outputs it spends and where their value goes. */
export interface SpendPlan {
  /** The outputs spent, largest first. */
  readonly inputs: readonly UnspentOutput[];
  /** Satoshis paid to the recipient. */
  readonly recipientValue: bigint;
  /** Satoshis returned to the wallet's address, or `undefined` when the rest is too small and goes to the fee. */
  readonly changeValue: bigint | undefined;
  /** The fee, in satoshis: the inputs minus the outputs. */
  readonly fee: bigint;
  /** The largest virtual size the signed transaction can have, in virtual bytes; the fee is paid for this size. */
  readonly vsize: number;
}

/** Fee rate estimates by confirmation target: the number of blocks (as text) to the rate in satoshis per vbyte. */
export type FeeEstimates = Readonly<Record<string, number>>;

/** Where a payment's outputs go: the recipient's script and the change script. */
export type SpendScripts = Pick<SpendRequest, 'recipientScript' | 'changeScript'>;

/** A signed transaction, ready to broadcast. */
export interface SignedTransaction {
  /** The raw transaction, as lower-case hex. */
  readonly hex: string;
  /** Its id, as block explorers show it. */
  readonly txid: string;
  /** The fee it pays, in satoshis. */
  readonly fee: bigint;
  /** Its virtual size, in virtual bytes. */
  readonly vsize: number;
}
