import { z } from 'zod';
import type { UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';
import { BTC_API_MESSAGES } from '#src/modules/btc/api/api.messages.ts';
import type { TargetedFeeEstimates } from '#src/modules/btc/api/api.types.ts';
import { TXID_PATTERN, ESPLORA_TARGET_BLOCKS } from '#src/modules/btc/api/api.constants.ts';

/** A transaction id: 64 lower-case hex digits. */
const txidSchema: z.ZodType<string, unknown> = z.string().regex(TXID_PATTERN);

/**
 * Builds the schema of one fee rate: a positive, finite number of sat/vB.
 *
 * @param {string} [message] - The error when the rate is missing or not a number; zod's own by default.
 *
 * @returns {z.ZodNumber} The schema.
 */
function feeRateSchema(message?: string): z.ZodNumber {
  return z
    .number(message === undefined ? undefined : { error: message })
    .positive()
    .finite();
}

/** The unspent outputs of an address, as Esplora lists them; the other fields are ignored. */
export const unspentOutputsSchema: z.ZodType<UnspentOutput[], unknown> = z.array(
  z
    .object({
      txid: txidSchema,
      vout: z.int().nonnegative(),
      value: z.int().nonnegative(),
      status: z.object({ confirmed: z.boolean() }),
    })
    .transform((output) => ({
      txid: output.txid,
      vout: output.vout,
      value: BigInt(output.value),
      confirmed: output.status.confirmed,
    })),
);

/** Fee rate estimates by confirmation target; the 3-block target must be there. */
export const feeEstimatesSchema: z.ZodType<TargetedFeeEstimates, unknown> = z
  .object({ [ESPLORA_TARGET_BLOCKS]: feeRateSchema(BTC_API_MESSAGES.missingTarget) })
  .catchall(feeRateSchema());
