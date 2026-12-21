import type { Messages } from '#src/modules/update/locales/messages.types.ts';

/** The German text of `ykwallet update`. */
export const DE: Messages = {
  usage: 'Aufruf: ykwallet update',
  help:
    'Aufruf: ykwallet update\n' +
    '\n' +
    'Zeigt das neueste Release von ykwallet auf npm und installiert es mit npm install --global, nachdem Sie mit y\n' +
    'geantwortet haben. Eine anders installierte Kopie bleibt unverändert. Der YubiKey wird nicht verwendet. Nur im\n' +
    'Online-Modus.\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  summary: 'ykwallet auf das neueste Release aktualisieren (online)',
  noArguments: (usage: string): string => `ykwallet update nimmt keine Argumente an. ${usage}`,
  notPublished: 'ykwallet hat noch kein Release auf npm',
  refused: (status: number): string =>
    `Die npm-Registry hat mit HTTP ${status} geantwortet. Versuchen Sie es später erneut.`,
  notJson: 'Die npm-Registry hat nicht mit JSON geantwortet',
  releaseContext: 'neuestes Release aus der npm-Registry',
  installedLine: (version: string): string => `Installiert: ${version}`,
  latestLine: (version: string, days: number): string =>
    `Neueste:     ${version} (vor ${days} ${days === 1 ? 'Tag' : 'Tagen'} veröffentlicht)`,
  releaseLine: (url: string): string => `Release:     ${url}`,
  freshRelease:
    'Dieses Release ist weniger als 7 Tage alt. Wenn Sie einige Tage warten, haben andere Zeit, Probleme darin zu finden.',
  installQuestion: (version: string): string => `${version} mit npm installieren?`,
  aborted: 'Nicht aktualisiert: Es wurde nichts installiert',
  upToDate: (version: string): string => `ykwallet ${version} ist aktuell`,
  updated: (before: string, after: string): string => `ykwallet von ${before} auf ${after} aktualisiert`,
  verifyHint: (url: string): string => `npm prüft nicht, wer ein Release gebaut hat. So überprüfen Sie es: ${url}`,
  notGlobal: (command: string): string =>
    `Diese Kopie von ykwallet liegt nicht im globalen Ordner des npm in Ihrem PATH und kann sich daher nicht selbst aktualisieren. Aktualisieren Sie sie so, wie Sie sie installiert haben (git pull bei einem Klon), oder installieren Sie das Release mit diesem npm: ${command}`,
  needsNewerNode: (version: string, minimum: string, current: string): string =>
    `ykwallet ${version} benötigt Node.js ${minimum} oder neuer, dies ist Node.js ${current}. Installieren Sie ein neueres Node.js und aktualisieren Sie dann.`,
  notInstalled: (version: string): string =>
    `npm ist fertig, aber ykwallet ${version} ist nicht installiert. Prüfen Sie mit: ykwallet --version`,
  manifestContext: 'package.json',
};
