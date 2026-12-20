import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the Esplora server: the reference every other locale follows. */
const EN = {
  /** The server answered with an error status: the URL, the status and its own text (maybe empty). */
  refused: (url: string, status: number, detail: string): string => {
    const reason = detail === '' ? '' : `: ${detail}`;
    return `${url} answered HTTP ${status}${reason}`;
  },
  /** The answer is not JSON; the URL follows. */
  notJson: (url: string): string => `${url} did not answer with JSON`,
  /** Name of the unspent outputs the server sent, in errors about them. */
  utxoContext: 'unspent outputs from the Esplora server',
  /** Name of the fee estimates the server sent, in errors about them. */
  feeContext: 'fee estimates from the Esplora server',
  /** The fee estimates lack the 3-block target. */
  missingTarget: 'must include the 3-block target',
  /** The server accepted the transaction under another id: ours, then theirs. */
  txidMismatch: (ours: string, theirs: string): string =>
    `The Esplora server answered the transaction ${ours} with another id (${theirs}): check it in a block explorer`,
};

/** The text of the Esplora server, in the locale of the environment. */
export const BTC_API_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
