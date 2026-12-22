import {
  STATUS_WORD_LENGTH,
  MAX_CHAINED_RESPONSES,
  MAX_TOTAL_RESPONSE_BYTES,
  MAX_SHORT_COMMAND_DATA_LENGTH,
  MAX_SHORT_RESPONSE_DATA_LENGTH,
} from '#src/core/apdu/apdu.constants.ts';

/** The French text of the APDU layer. */
export const FR = {
  notAllowed: (header: string): string => `APDU non autorisée : ${header}`,
  dataNotAllowed: (header: string): string => `APDU non autorisée : ${header} (données de commande non autorisées)`,
  commandFailed: (description: string, statusWord: string, retryNote: string): string =>
    `${description} : échec (SW=${statusWord}${retryNote})`,
  wrongPinTries: (tries: number): string => ` : code PIN incorrect, essais restants : ${tries}`,
  chainTooLong: `La réponse chaînée de la carte dépasse ${MAX_CHAINED_RESPONSES} commandes GET RESPONSE de suite`,
  responseTooLarge: `La réponse de la carte dépasse ${MAX_TOTAL_RESPONSE_BYTES} octets`,
  commandContext: 'commande APDU',
  getResponseLengthContext: 'longueur de GET RESPONSE',
  responseContext: 'réponse de la carte',
  commandDataTooLong: `les données de commande ne doivent pas dépasser ${MAX_SHORT_COMMAND_DATA_LENGTH} octets`,
  responseLength: `la réponse doit comporter de ${STATUS_WORD_LENGTH} à ${MAX_SHORT_RESPONSE_DATA_LENGTH + STATUS_WORD_LENGTH} octets`,
  tagTooLong: 'Étiquette BER trop longue dans la réponse de la carte',
  truncatedElement: 'Élément TLV tronqué dans la réponse de la carte',
  indefiniteLength: 'Longueur BER indéfinie non prise en charge dans la réponse de la carte',
  lengthTooLong: 'Longueur BER trop longue dans la réponse de la carte',
  noProgress: 'TLV mal formé dans la réponse de la carte (aucune progression)',
};
