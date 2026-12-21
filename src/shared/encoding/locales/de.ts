/** The German text of the encoding helpers. */
export const DE = {
  truncatedResponse: (index: number, length: number): string =>
    `Abgeschnittene Kartenantwort (Byte ${index} von ${length})`,
  invalidTag: (tag: number): string => `Ungültiges Datenobjekt-Tag ${tag}`,
  notBuffer: 'muss ein Buffer sein',
  wrongLength: (length: number): string => `muss genau ${length} Bytes lang sein`,
};
