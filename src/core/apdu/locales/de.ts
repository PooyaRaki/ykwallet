import type { Messages } from '#src/core/apdu/locales/messages.types.ts';
import {
  STATUS_WORD_LENGTH,
  MAX_CHAINED_RESPONSES,
  MAX_TOTAL_RESPONSE_BYTES,
  MAX_SHORT_COMMAND_DATA_LENGTH,
  MAX_SHORT_RESPONSE_DATA_LENGTH,
} from '#src/core/apdu/apdu.constants.ts';

/** The German text of the APDU layer. */
export const DE: Messages = {
  notAllowed: (header: string): string => `APDU nicht erlaubt: ${header}`,
  dataNotAllowed: (header: string): string => `APDU nicht erlaubt: ${header} (Befehlsdaten nicht erlaubt)`,
  commandFailed: (description: string, statusWord: string, retryNote: string): string =>
    `${description}: fehlgeschlagen (SW=${statusWord}${retryNote})`,
  wrongPinTries: (tries: number): string => `: falsche PIN, verbleibende Versuche: ${tries}`,
  chainTooLong: `Die verkettete Kartenantwort überschreitet ${MAX_CHAINED_RESPONSES} GET-RESPONSE-Folgebefehle`,
  responseTooLarge: `Die Kartenantwort überschreitet ${MAX_TOTAL_RESPONSE_BYTES} Bytes`,
  commandContext: 'APDU-Befehl',
  getResponseLengthContext: 'GET-RESPONSE-Länge',
  responseContext: 'Kartenantwort',
  commandDataTooLong: `Befehlsdaten dürfen höchstens ${MAX_SHORT_COMMAND_DATA_LENGTH} Bytes lang sein`,
  responseLength: `Antwort muss ${STATUS_WORD_LENGTH}–${MAX_SHORT_RESPONSE_DATA_LENGTH + STATUS_WORD_LENGTH} Bytes lang sein`,
  tagTooLong: 'BER-Tag in der Kartenantwort zu lang',
  truncatedElement: 'Abgeschnittenes TLV-Element in der Kartenantwort',
  indefiniteLength: 'Nicht unterstützte unbestimmte BER-Länge in der Kartenantwort',
  lengthTooLong: 'BER-Länge in der Kartenantwort zu lang',
  noProgress: 'Fehlerhaftes TLV in der Kartenantwort (kein Fortschritt)',
};
