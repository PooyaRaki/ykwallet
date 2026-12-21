/** The Spanish text of the encoding helpers. */
export const ES = {
  truncatedResponse: (index: number, length: number): string =>
    `Respuesta de la tarjeta truncada (byte ${index} de ${length})`,
  invalidTag: (tag: number): string => `Etiqueta de objeto de datos no válida: ${tag}`,
  notBuffer: 'debe ser un Buffer',
  wrongLength: (length: number): string => `debe tener exactamente ${length} bytes`,
};
