/** The French text of the encoding helpers. */
export const FR = {
  truncatedResponse: (index: number, length: number): string =>
    `Réponse de la carte tronquée (octet ${index} sur ${length})`,
  invalidTag: (tag: number): string => `Étiquette d’objet de données non valide : ${tag}`,
  notBuffer: 'doit être un Buffer',
  wrongLength: (length: number): string => `doit comporter exactement ${length} octets`,
};
