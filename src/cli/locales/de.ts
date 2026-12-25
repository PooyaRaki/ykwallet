/** The German text of the `ykwallet` command itself. */
export const DE = {
  noHelpRoute: 'Die Routen enthalten keine Hilfe-Route (eine Flag-Route der obersten Ebene ohne Hilfetext)',
  nodeTooOld: (current: string, minimum: string): string =>
    `ykwallet benötigt Node.js ${minimum} oder neuer, dies ist Node.js ${current}. Installieren Sie ein neueres Node.js und starten Sie es erneut.`,
};
