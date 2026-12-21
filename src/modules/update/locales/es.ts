/** The Spanish text of `ykwallet update`. */
export const ES = {
  usage: 'Uso: ykwallet update',
  help:
    'Uso: ykwallet update\n' +
    '\n' +
    'Muestra la última versión de ykwallet en npm y, después de que responda y, la instala con npm install --global.\n' +
    'Una copia que no se haya instalado de ese modo no se modifica. No se usa la YubiKey. Solo en modo en línea.\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  summary: 'Actualizar ykwallet a su última versión (en línea)',
  noArguments: (usage: string): string => `ykwallet update no admite argumentos. ${usage}`,
  notPublished: 'ykwallet aún no tiene ninguna versión publicada en npm',
  refused: (status: number): string =>
    `El registro de npm ha respondido HTTP ${status}. Vuelva a intentarlo más tarde.`,
  notJson: 'El registro de npm no ha respondido con JSON',
  releaseContext: 'última versión del registro de npm',
  installedLine: (version: string): string => `Instalada: ${version}`,
  latestLine: (version: string, days: number): string =>
    `Última:    ${version} (publicada hace ${days} ${days === 1 ? 'día' : 'días'})`,
  releaseLine: (url: string): string => `Página:    ${url}`,
  freshRelease:
    'Esta versión se publicó hace menos de 7 días. Esperar unos días da tiempo a que otros encuentren problemas en ella.',
  installQuestion: (version: string): string => `¿Instalar ${version} con npm?`,
  aborted: 'No se ha actualizado: no se ha instalado nada',
  upToDate: (version: string): string => `ykwallet ${version} está actualizado`,
  updated: (before: string, after: string): string => `ykwallet se ha actualizado de ${before} a ${after}`,
  verifyHint: (url: string): string =>
    `npm no comprueba quién ha compilado una versión. Para verificarla, consulte: ${url}`,
  notGlobal: (command: string): string =>
    `Esta copia de ykwallet no está en la carpeta global del npm de su PATH, así que no puede actualizarse sola. Actualícela del mismo modo en que la instaló (git pull si es un clon), o instale la versión publicada con ese npm: ${command}`,
  needsNewerNode: (version: string, minimum: string, current: string): string =>
    `ykwallet ${version} necesita Node.js ${minimum} o posterior, y este es Node.js ${current}. Instale una versión más reciente de Node.js y después actualice.`,
  notInstalled: (version: string): string =>
    `npm ha terminado, pero ykwallet ${version} no está instalado. Compruébelo con: ykwallet --version`,
  manifestContext: 'package.json',
};
