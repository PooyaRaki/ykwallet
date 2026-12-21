/** The Spanish text of the `ykwallet` command itself. */
export const ES = {
  noHelpRoute: 'Las rutas no incluyen ninguna ruta de ayuda (una ruta de opción de nivel superior sin texto de ayuda)',
  nodeTooOld: (current: string, minimum: string): string =>
    `ykwallet necesita Node.js ${minimum} o posterior, y este es Node.js ${current}. Instale una versión más reciente de Node.js y vuelva a ejecutarlo.`,
  onlineOnly: (path: readonly string[]): string =>
    `${['ykwallet', ...path].join(' ')} solo funciona en modo en línea, y ykwallet está sin conexión. Cambie al modo en línea con: ykwallet mode online`,
  offlineOnly: (path: readonly string[]): string =>
    `${['ykwallet', ...path].join(' ')} solo funciona en modo sin conexión, y ykwallet está en línea. Cambie al modo sin conexión con: ykwallet mode offline`,
};
