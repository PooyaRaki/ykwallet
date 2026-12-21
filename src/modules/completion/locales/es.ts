/** The Spanish text of `ykwallet completion`. */
export const ES = {
  summary: 'Configurar el autocompletado con Tab',
  usage: 'Uso: ykwallet completion install [zsh | bash]',
  help:
    'Uso: ykwallet completion install [zsh | bash]\n' +
    '\n' +
    'Configura el autocompletado con Tab para su shell, o para la que indique. Muestra la línea que añade al archivo\n' +
    'de inicio de la shell (como ~/.zshrc) y, después de que responda y, la añade. No cambia nada más en el archivo.\n' +
    'Para deshacerlo, elimine esa línea.\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  installSummary: 'Configurar el autocompletado con Tab para zsh o bash',
  oneShell: (usage: string): string => `Se esperaba como máximo una shell. ${usage}`,
  shellFormat: 'debe ser zsh o bash',
  environmentContext: 'variables de entorno',
  unknownShell:
    'El autocompletado con Tab funciona en zsh y bash, y su shell no parece ser ninguna de las dos. Para configurarlo en una de ellas, ejecute: ykwallet completion install zsh (o bash)',
  notOnWindows: 'El autocompletado con Tab funciona en zsh y bash, solo en Linux y macOS',
  noScript: (path: string): string =>
    `Esta copia de ykwallet no tiene script de autocompletado (${path}). En un clon, ejecute primero yarn build.`,
  plan: (startupFile: string, line: string): string => `Se añadirá esta línea al final de ${startupFile}:\n\n${line}\n`,
  question: '¿Añadirla?',
  aborted: 'No se ha configurado el autocompletado con Tab: no se ha cambiado nada',
  installed: (shell: string, startupFile: string): string =>
    `El autocompletado con Tab para ${shell} está configurado en ${startupFile}. Abra un terminal nuevo para usarlo.`,
  alreadyInstalled: (shell: string, startupFile: string): string =>
    `El autocompletado con Tab para ${shell} ya está configurado en ${startupFile}. Si Tab no funciona, abra un terminal nuevo.`,
};
