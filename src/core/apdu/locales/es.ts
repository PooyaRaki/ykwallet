import {
  STATUS_WORD_LENGTH,
  MAX_CHAINED_RESPONSES,
  MAX_TOTAL_RESPONSE_BYTES,
  MAX_SHORT_COMMAND_DATA_LENGTH,
  MAX_SHORT_RESPONSE_DATA_LENGTH,
} from '#src/core/apdu/apdu.constants.ts';

/** The Spanish text of the APDU layer. */
export const ES = {
  notAllowed: (header: string): string => `APDU no permitida: ${header}`,
  dataNotAllowed: (header: string): string => `APDU no permitida: ${header} (datos del comando no permitidos)`,
  commandFailed: (description: string, statusWord: string, retryNote: string): string =>
    `${description}: error (SW=${statusWord}${retryNote})`,
  wrongPinTries: (tries: number): string => `: PIN incorrecto, intentos restantes: ${tries}`,
  chainTooLong: `La respuesta encadenada de la tarjeta supera los ${MAX_CHAINED_RESPONSES} comandos GET RESPONSE de continuación`,
  responseTooLarge: `La respuesta de la tarjeta supera los ${MAX_TOTAL_RESPONSE_BYTES} bytes`,
  commandContext: 'comando APDU',
  getResponseLengthContext: 'longitud de GET RESPONSE',
  responseContext: 'respuesta de la tarjeta',
  commandDataTooLong: `los datos del comando deben tener como máximo ${MAX_SHORT_COMMAND_DATA_LENGTH} bytes`,
  responseLength: `la respuesta debe tener entre ${STATUS_WORD_LENGTH} y ${MAX_SHORT_RESPONSE_DATA_LENGTH + STATUS_WORD_LENGTH} bytes`,
  tagTooLong: 'Etiqueta BER demasiado larga en la respuesta de la tarjeta',
  truncatedElement: 'Elemento TLV truncado en la respuesta de la tarjeta',
  indefiniteLength: 'Longitud BER indefinida no admitida en la respuesta de la tarjeta',
  lengthTooLong: 'Longitud BER demasiado larga en la respuesta de la tarjeta',
  noProgress: 'TLV mal formado en la respuesta de la tarjeta (sin avance)',
};
