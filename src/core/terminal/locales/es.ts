import { MAX_ENTRY_ATTEMPTS } from '#src/core/terminal/terminal.constants.ts';

/** The Spanish text of the terminal layer. */
export const ES = {
  cancelled: (label: string): string => `Entrada cancelada: ${label}`,
  controlKey: (label: string): string =>
    `${label}: contiene una tecla de control (Tab, Esc, una flecha o una tecla con Ctrl); vuelva a escribir la entrada`,
  tooLong: (label: string, maxBytes: number): string => `${label}: supera los ${maxBytes} bytes`,
  tooManyAttempts: (reason: string): string => `Se abandona tras ${MAX_ENTRY_ATTEMPTS} intentos fallidos: ${reason}`,
  tooManyCharacters: (label: string, maxLength: number): string => `${label}: supera los ${maxLength} caracteres`,
  invalidAnswer: (label: string): string => `${label}: respuesta no admitida`,
  choiceRange: (count: number): string => `debe ser un número del 1 al ${count}`,
  notTty: 'Este comando debe ejecutarse en un terminal interactivo (stdin no es un TTY)',
  closed: 'El terminal está cerrado',
  promptActive: 'Ya hay una solicitud de entrada activa en el terminal',
  inputClosed: 'Se ha cerrado la entrada del terminal',
  errorPrefix: 'Error: ',
  fieldPrompt: (label: string, hint: string, fallback: string | undefined): string =>
    fallback === undefined ? `${label} (${hint}): ` : `${label} (${hint}) [${fallback}]: `,
  required: (label: string): string => `${label}: campo obligatorio`,
  refusedValue: (label: string, reason: string): string => `${label} ${reason}`,
  unset: '—',
  shortened: (start: string, length: number): string => `${start}… (${length} caracteres)`,
  formKeys: '↑/↓ para moverse, Enter para editar (o para terminar, en la última fila): ',
  formIncomplete: (labels: readonly string[]): string => `Rellene primero: ${labels.join(', ')}`,
  answerLabel: 'Respuesta',
  yes: 'y',
  yesNoAnswers: ['y', 'Y', 'n', 'N'],
  yesNoHint: (isDefaultYes: boolean): string => `y = sí, n = no, Enter = ${isDefaultYes ? 'sí' : 'no'}`,
  entriesDiffer: 'Las dos entradas no coinciden',
};
