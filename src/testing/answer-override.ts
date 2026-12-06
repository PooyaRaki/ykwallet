import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';

/**
 * Wraps a card so chosen commands get a fixed answer instead of reaching it, as a misbehaving card would.
 *
 * @param {Transmit} transmit - The card every other command goes to.
 * @param {Readonly<Record<string, string>>} answers - Status word in hex (`'6A80'`) per command header in upper-case
 * hex (`'00200081'`); a listed command never reaches the card.
 *
 * @returns {Transmit} Sends one APDU, answering the listed headers itself.
 */
export function answerInstead(transmit: Transmit, answers: Readonly<Record<string, string>>): Transmit {
  return (apdu: Buffer): Promise<Buffer> => {
    const answer = answers[apdu.subarray(0, 4).toString('hex').toUpperCase()];
    return answer === undefined ? transmit(apdu) : Promise.resolve(Buffer.from(answer, 'hex'));
  };
}
