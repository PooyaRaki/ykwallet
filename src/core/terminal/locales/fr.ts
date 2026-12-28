import { MAX_ENTRY_ATTEMPTS } from '#src/core/terminal/terminal.constants.ts';

/** The French text of the terminal layer. */
export const FR = {
  cancelled: (label: string): string => `Saisie annulée : ${label}`,
  controlKey: (label: string): string =>
    `${label} : contient une touche de contrôle (Tab, Échap, une flèche ou une touche avec Ctrl) ; recommencez la saisie`,
  tooLong: (label: string, maxBytes: number): string => `${label} : dépasse ${maxBytes} octets`,
  tooManyAttempts: (reason: string): string =>
    `Abandon après ${MAX_ENTRY_ATTEMPTS} tentatives infructueuses : ${reason}`,
  tooManyCharacters: (label: string, maxLength: number): string => `${label} : dépasse ${maxLength} caractères`,
  invalidAnswer: (label: string): string => `${label} : réponse non acceptée`,
  choiceRange: (count: number): string => `doit être un nombre de 1 à ${count}`,
  notTty: 'Cette commande doit être exécutée dans un terminal interactif (stdin n’est pas un TTY)',
  closed: 'Le terminal est fermé',
  promptActive: 'Une demande de saisie est déjà active dans le terminal',
  inputClosed: 'L’entrée du terminal est fermée',
  errorPrefix: 'Erreur : ',
  fieldPrompt: (label: string, hint: string, fallback: string | undefined): string =>
    fallback === undefined ? `${label} (${hint}) : ` : `${label} (${hint}) [${fallback}] : `,
  required: (label: string): string => `${label} : champ obligatoire`,
  refusedValue: (label: string, reason: string): string => `${label} ${reason}`,
  unset: '—',
  shortened: (start: string, length: number): string => `${start}… (${length} caractères)`,
  formKeys: '↑/↓ pour se déplacer, Entrée pour modifier (ou pour terminer, sur la dernière ligne) : ',
  formIncomplete: (labels: readonly string[]): string => `À remplir d’abord : ${labels.join(', ')}`,
  answerLabel: 'Réponse',
  yes: 'y',
  yesNoAnswers: ['y', 'Y', 'n', 'N'],
  yesNoHint: (isDefaultYes: boolean): string => `y = oui, n = non, Entrée = ${isDefaultYes ? 'oui' : 'non'}`,
  entriesDiffer: 'Les deux saisies ne correspondent pas',
};
