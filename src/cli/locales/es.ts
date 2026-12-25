/** The Spanish text of the `ykwallet` command itself. */
export const ES = {
  noHelpRoute: 'Las rutas no incluyen ninguna ruta de ayuda (una ruta de opción de nivel superior sin texto de ayuda)',
  nodeTooOld: (current: string, minimum: string): string =>
    `ykwallet necesita Node.js ${minimum} o posterior, y este es Node.js ${current}. Instale una versión más reciente de Node.js y vuelva a ejecutarlo.`,
};
