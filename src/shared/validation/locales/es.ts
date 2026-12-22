/** The Spanish text of the validation helpers. */
export const ES = {
  invalid: (context: string, details: string): string => `Dato no válido (${context}): ${details}`,
  invalidAddress:
    'debe ser una dirección de 20 bytes con el prefijo 0x y una suma de comprobación válida (o toda en minúsculas)',
};
