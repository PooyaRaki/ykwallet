/** The French text of the `ykwallet` command itself. */
export const FR = {
  noHelpRoute: 'Les routes ne contiennent aucune route d’aide (une route d’option de premier niveau sans texte d’aide)',
  nodeTooOld: (current: string, minimum: string): string =>
    `ykwallet nécessite Node.js ${minimum} ou une version ultérieure, et ceci est Node.js ${current}. Installez une version plus récente de Node.js, puis relancez-le.`,
  onlineOnly: (path: readonly string[]): string =>
    `${['ykwallet', ...path].join(' ')} ne fonctionne qu’en mode en ligne, et ykwallet est hors ligne. Passez en mode en ligne avec : ykwallet mode online`,
  offlineOnly: (path: readonly string[]): string =>
    `${['ykwallet', ...path].join(' ')} ne fonctionne qu’en mode hors ligne, et ykwallet est en ligne. Passez en mode hors ligne avec : ykwallet mode offline`,
};
