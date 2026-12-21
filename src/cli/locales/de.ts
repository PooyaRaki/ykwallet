import type { Messages } from '#src/cli/locales/messages.types.ts';

/** The German text of the `ykwallet` command itself. */
export const DE: Messages = {
  noHelpRoute: 'Die Routen enthalten keine Hilfe-Route (eine Flag-Route der obersten Ebene ohne Hilfetext)',
  nodeTooOld: (current: string, minimum: string): string =>
    `ykwallet benötigt Node.js ${minimum} oder neuer, dies ist Node.js ${current}. Installieren Sie ein neueres Node.js und starten Sie es erneut.`,
  onlineOnly: (path: readonly string[]): string =>
    `${['ykwallet', ...path].join(' ')} funktioniert nur im Online-Modus, und ykwallet ist offline. In den Online-Modus wechseln Sie mit: ykwallet mode online`,
  offlineOnly: (path: readonly string[]): string =>
    `${['ykwallet', ...path].join(' ')} funktioniert nur im Offline-Modus, und ykwallet ist online. In den Offline-Modus wechseln Sie mit: ykwallet mode offline`,
};
