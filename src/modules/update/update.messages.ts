import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `ykwallet update`: the reference every other locale follows. */
const EN = {
  /** Usage line. */
  usage: 'Usage: ykwallet update',
  /** Help of `ykwallet update --help`: the usage line, what the command does and its options. */
  help:
    'Usage: ykwallet update\n' +
    '\n' +
    'Shows the latest release of ykwallet on npm and, after you answer y, installs it with npm install --global.\n' +
    'A copy that was not installed that way is left alone. The YubiKey is not used. Online mode only.\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** One line on `ykwallet update`, for the overview. */
  summary: 'Update ykwallet to its latest release (online)',
  /** Arguments were given; the usage line follows. */
  noArguments: (usage: string): string => `ykwallet update takes no arguments. ${usage}`,
  /** The npm registry does not know the package. */
  notPublished: 'ykwallet has no release on npm yet',
  /** The npm registry answered with an error; the HTTP status follows. */
  refused: (status: number): string => `The npm registry answered HTTP ${status}. Try again later.`,
  /** The npm registry's answer is not JSON. */
  notJson: 'The npm registry did not answer with JSON',
  /** Name of the release the npm registry describes, in errors about it. */
  releaseContext: 'latest release from the npm registry',
  /** The installed version. */
  installedLine: (version: string): string => `Installed: ${version}`,
  /** The latest version, and how many whole days ago it was published. */
  latestLine: (version: string, days: number): string =>
    `Latest:    ${version} (published ${days} ${days === 1 ? 'day' : 'days'} ago)`,
  /** Where the release is described; its page follows. */
  releaseLine: (url: string): string => `Release:   ${url}`,
  /** The release is only days old. */
  freshRelease: 'This release is less than 7 days old. Waiting a few days gives others time to find problems in it.',
  /** Asks to install; the version follows. */
  installQuestion: (version: string): string => `Install ${version} with npm?`,
  /** The question was not answered with yes. */
  aborted: 'Not updated: nothing was installed',
  /** Nothing to do; the installed version follows. */
  upToDate: (version: string): string => `ykwallet ${version} is up to date`,
  /** The update is installed: the version before, then the version now. */
  updated: (before: string, after: string): string => `Updated ykwallet from ${before} to ${after}`,
  /** Where to read how to verify the installed release; the guide's page follows. */
  verifyHint: (url: string): string => `npm does not check who built a release. To verify it: ${url}`,
  /** This copy is not one the npm on the PATH manages; the command that installs the release globally follows. */
  notGlobal: (command: string): string =>
    `This copy of ykwallet is not in the global folder of the npm on your PATH, so it cannot update itself. Update it the way you installed it (git pull for a clone), or install the release with that npm: ${command}`,
  /** The release does not run on this Node.js: the version, the Node.js it needs, and the running one. */
  needsNewerNode: (version: string, minimum: string, current: string): string =>
    `ykwallet ${version} needs Node.js ${minimum} or later, and this is Node.js ${current}. Install a newer Node.js, then update.`,
  /** npm reported success, yet the version is not there; the version follows. */
  notInstalled: (version: string): string =>
    `npm finished, but ykwallet ${version} is not installed. Check with: ykwallet --version`,
  /** Name of this copy's package.json, in errors about it. */
  manifestContext: 'package.json',
};

/** The German text of `ykwallet update`. */
const DE: typeof EN = {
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

/** The text of `ykwallet update`, in the locale of the environment. */
export const UPDATE_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
