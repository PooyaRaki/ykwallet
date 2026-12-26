import { z } from 'zod';
import { parseBtcAmount } from '#src/modules/btc/tx/amount.ts';
import { stringOption } from '#src/core/router/option-value.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { MIN_FEE_RATE } from '#src/modules/btc/tx/tx.constants.ts';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { isBitcoinAddress } from '#src/modules/btc/tx/destination.ts';
import type { SendRequest } from '#src/modules/btc/send/send.types.ts';
import { BTC_SEND_MESSAGES } from '#src/modules/btc/send/send.messages.ts';
import { MAX_AMOUNT, BTC_SEND_PATH, BTC_SEND_OPTIONS, FEE_RATE_PATTERN } from '#src/modules/btc/send/send.constants.ts';

/** `--fee-rate`, when given: a plain decimal number of at least 1 sat/vB. */
const feeRateSchema: z.ZodType<number | undefined, string | undefined> = z
  .string()
  .regex(FEE_RATE_PATTERN, { message: BTC_SEND_MESSAGES.feeRateFormat })
  .transform(Number)
  .pipe(z.number().min(MIN_FEE_RATE, { message: BTC_SEND_MESSAGES.feeRateFormat }))
  .optional();

/** The amount: `max`, or BTC with at most 8 decimals. */
const amountSchema: z.ZodType<bigint | 'max', string> = z.string().transform((text, context) => {
  if (text === MAX_AMOUNT) {
    return MAX_AMOUNT;
  }
  try {
    return parseBtcAmount(text);
  } catch (error) {
    context.addIssue({ code: 'custom', message: errorMessage(error) });
    return z.NEVER;
  }
});

/** The recipient: an address of either network; which one is configured is known only once the settings are read. */
const destinationSchema: z.ZodType<string, string> = z
  .string()
  .refine(isBitcoinAddress, { message: BTC_TX_MESSAGES.invalidAddress });

/** The arguments of `ykwallet btc send`: an address, an amount (or `max`), and an optional `--fee-rate`. */
export const btcSendArgumentsSchema: z.ZodType<SendRequest> = z
  .object({ options: optionsSchema(BTC_SEND_PATH, BTC_SEND_OPTIONS), positionals: z.array(z.string()) })
  .transform(({ options, positionals }, context) => {
    const [destination, amount, ...extra] = positionals;
    if (destination === undefined || amount === undefined || extra.length > 0) {
      context.addIssue({ code: 'custom', message: BTC_SEND_MESSAGES.twoArguments(BTC_SEND_MESSAGES.usage) });
      return z.NEVER;
    }
    return { destination, amount, feeRate: stringOption(options, '--fee-rate') };
  })
  .pipe(z.object({ destination: destinationSchema, amount: amountSchema, feeRate: feeRateSchema }));
