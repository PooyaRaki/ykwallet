/** The French text of the validation helpers. */
export const FR = {
  invalid: (context: string, details: string): string => `Donnée non valide (${context}) : ${details}`,
  invalidAddress:
    'doit être une adresse de 20 octets avec le préfixe 0x et une somme de contrôle valide (ou entièrement en minuscules)',
};
