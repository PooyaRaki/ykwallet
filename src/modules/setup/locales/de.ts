import { PASSPHRASE_MAX_LENGTH } from '#src/modules/setup/setup.constants.ts';
import {
  PW3_MAX_LENGTH,
  PW3_MIN_LENGTH,
  DEFAULT_USER_PIN,
  DEFAULT_ADMIN_PIN,
} from '#src/core/openpgp/openpgp.constants.ts';

/** The German text of `ykwallet setup`. */
export const DE = {
  usage: 'Aufruf: ykwallet setup',
  help:
    'Aufruf: ykwallet setup\n' +
    '\n' +
    'Richtet einen YubiKey zum Signieren ein: erzeugt seine Ethereum- und Bitcoin-Schlüssel (aus einer neuen Seed-Phrase\n' +
    'auf diesem Computer oder auf dem YubiKey selbst) oder stellt sie aus ihrer Seed-Phrase wieder her, setzt die PINs\n' +
    'und die Signaturrichtlinie und gibt beide Adressen aus. Der Befehl schreibt auf die Karte und ersetzt bereits\n' +
    'vorhandene Schlüssel (im Signatur- oder Authentifizierungs-Slot, auch einen SSH- oder GPG-Schlüssel) erst,\n' +
    'nachdem Sie overwrite eingegeben haben.\n' +
    '\n' +
    'Der Befehl verwendet nie das Netzwerk.\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  stderrRedirected:
    'ykwallet setup muss in ein Terminal schreiben, aber stderr ist in eine Datei oder Pipe umgeleitet, in der die ' +
    'Seed-Phrase landen würde; führen Sie es erneut aus, ohne stderr umzuleiten',
  keyChanged: (readerName: string): string =>
    `Der YubiKey im Leser „${readerName}“ ist nicht der ausgewählte (Seriennummer geändert); er wird nicht eingerichtet`,
  aborted: 'Einrichtung vom Benutzer abgebrochen',
  answerLabel: 'Antwort',
  confirmationLabel: 'Bestätigung',
  writeStep: {
    verifyAdminPin: { name: 'Prüfung der Admin-PIN', progress: 'Admin-PIN wird geprüft…' },
    kdf: { name: 'PIN-Hashing (KDF)', progress: 'PIN-Hashing (KDF) wird eingeschaltet…' },
    userPin: { name: 'neue Benutzer-PIN', progress: 'Neue Benutzer-PIN wird gesetzt…' },
    adminPin: { name: 'neue Admin-PIN', progress: 'Neue Admin-PIN wird gesetzt…' },
    verifyNewAdminPin: { name: 'Prüfung der neuen Admin-PIN', progress: 'Neue Admin-PIN wird geprüft…' },
    attributes: { name: 'Schlüsselattribute', progress: 'Schlüsselattribute werden geschrieben…' },
    keyImport: { name: 'Schlüsselimport', progress: 'Schlüssel wird importiert…' },
    keyGeneration: { name: 'Schlüsselerzeugung', progress: 'Schlüssel wird auf dem YubiKey erzeugt…' },
    fingerprint: { name: 'Fingerabdruck', progress: 'Fingerabdruck des Schlüssels wird geschrieben…' },
    generationTime: { name: 'Erzeugungszeitpunkt', progress: 'Erzeugungszeitpunkt des Schlüssels wird geschrieben…' },
    authFingerprint: {
      name: 'Fingerabdruck des Bitcoin-Schlüssels',
      progress: 'Fingerabdruck des Bitcoin-Schlüssels wird geschrieben…',
    },
    authGenerationTime: {
      name: 'Erzeugungszeitpunkt des Bitcoin-Schlüssels',
      progress: 'Erzeugungszeitpunkt des Bitcoin-Schlüssels wird geschrieben…',
    },
    touch: { name: 'Touch-Richtlinie', progress: 'Touch-Richtlinie wird auf fixed gesetzt…' },
    authTouch: {
      name: 'Touch-Richtlinie des Bitcoin-Schlüssels',
      progress: 'Touch-Richtlinie des Bitcoin-Schlüssels wird auf fixed gesetzt…',
    },
    resettingCode: { name: 'Rücksetzcode', progress: 'Rücksetzcode wird durch einen unbekannten ersetzt…' },
    pinOnce: { name: 'PIN für nur eine Signatur', progress: 'PIN wird auf nur eine Signatur eingestellt…' },
  },
  stoppedAt: (step: string, reason: string, pins: string): string =>
    `Einrichtung abgebrochen bei „${step}“: ${reason}. ${pins}`,
  notWritten: (step: string, reason: string): string => `„${step}“ wurde nicht geschrieben: ${reason}`,
  pinsUnchanged: 'Die PINs auf der Karte sind unverändert, und es wurde kein Schlüssel geschrieben.',
  pinsFactory: `Die PINs sind jetzt die Werksvorgaben (Benutzer ${DEFAULT_USER_PIN}, Admin ${DEFAULT_ADMIN_PIN}), und es wurde kein Schlüssel geschrieben.`,
  pinsChanged: (user: string, admin: string): string =>
    `Die Benutzer-PIN ist ${user} und die Admin-PIN ist ${admin}; es wurde kein Schlüssel geschrieben.`,
  pinsUncertain: (failed: string, worked: string): string =>
    `Die Karte hat diesen Schritt nicht bestätigt. Falls er nicht ausgeführt wurde: ${failed} Falls doch: ${worked}`,
  oldResettingCode: 'Der alte Rücksetzcode funktioniert möglicherweise noch.',
  pinState: {
    user: { unchanged: 'unverändert', factory: `die Werksvorgabe ${DEFAULT_USER_PIN}`, new: 'die neue' },
    admin: { unchanged: 'unverändert', factory: `die Werksvorgabe ${DEFAULT_ADMIN_PIN}`, new: 'die neue' },
  },
  keyAbandoned: {
    seed: 'Es wurde kein Schlüssel geschrieben. Vernichten Sie die aufgeschriebene Seed-Phrase; sie ist auf keiner Karte.',
    restore:
      'Es wurde kein Schlüssel geschrieben. Bewahren Sie Ihre Seed-Phrase auf: Sie ist weiterhin das Backup dieses ' +
      'Schlüssels.',
    card:
      'Die Schlüsselerzeugung wurde nicht abgeschlossen. Die Karte enthält vielleicht keinen Schlüssel oder einen neuen, ' +
      'den sie nicht melden konnte; verwenden Sie sie nicht, bis setup erneut ausgeführt wurde.',
  },
  keyPartlyWritten: {
    seed:
      'Der Bitcoin-Schlüssel konnte nicht geschrieben werden, aber der neue Ethereum-Schlüssel ist vielleicht schon auf ' +
      'der Karte. Bewahren Sie die aufgeschriebene Seed-Phrase auf, und führen Sie setup erneut aus (Option 3), bevor ' +
      'Sie diese Karte verwenden.',
    restore:
      'Der Bitcoin-Schlüssel konnte nicht geschrieben werden, aber der Ethereum-Schlüssel ist vielleicht schon auf der ' +
      'Karte. Bewahren Sie Ihre Seed-Phrase auf, und führen Sie setup erneut aus (Option 3), bevor Sie diese Karte ' +
      'verwenden.',
  },
  keyMismatch: {
    seed:
      'Der Schlüssel auf der Karte stimmt nicht mit dem erzeugten Schlüssel überein. Vernichten Sie die ' +
      'aufgeschriebene Seed-Phrase, und verwenden Sie diese Karte nicht, bis setup erneut ausgeführt wurde.',
    restore:
      'Der Schlüssel auf der Karte stimmt nicht mit dem wiederhergestellten Schlüssel überein. Bewahren Sie Ihre ' +
      'Seed-Phrase auf, und verwenden Sie diese Karte nicht, bis setup erneut ausgeführt wurde.',
    card:
      'Der Schlüssel auf der Karte stimmt nicht mit dem von ihr erzeugten Schlüssel überein. Verwenden Sie diese Karte ' +
      'nicht, bis setup erneut ausgeführt wurde.',
  },
  overwriteAnswer: 'overwrite',
  overwritePrompt:
    'Geben Sie "overwrite" ein, um diese Schlüssel zu vernichten und fortzufahren (alles andere bricht ab): ',
  overwriteTitle: 'Setup vernichtet die Schlüssel auf dieser Karte',
  overwriteListHead: 'Jetzt auf der Karte:',
  overwriteItem: {
    ethereum: [
      'Ethereum-Schlüssel: Davon abhängige Konten sind auf',
      'jeder EVM-Chain verloren, wenn Sie seine Seed-Phrase',
      'nicht aufbewahrt haben.',
    ],
    bitcoin: ['Bitcoin-Schlüssel: Sein Guthaben ist verloren, wenn Sie', 'seine Seed-Phrase nicht aufbewahrt haben.'],
    otherAuthentication: ['Ein anderer Schlüssel im Authentifizierungs-Slot,', 'etwa ein SSH- oder GPG-Schlüssel.'],
  },
  cannotBeUndone: 'Dies kann nicht rückgängig gemacht werden.',
  seedDoneAnswer: 'done',
  seedDonePrompt: 'Geben Sie "done" ein, sobald die 24 Wörter auf Papier stehen: ',
  adminPinPrompt: 'Admin-PIN des YubiKeys: ',
  adminPinLabel: 'Admin-PIN',
  adminPinLength: `Die Admin-PIN muss ${PW3_MIN_LENGTH} bis ${PW3_MAX_LENGTH} Bytes lang sein`,
  pinName: { user: 'Benutzer-PIN', admin: 'Admin-PIN' },
  newPinPrompt: (name: string): string => `Neue ${name}: `,
  newPinRepeatPrompt: (name: string): string => `Neue ${name} wiederholen: `,
  newPinLabel: (name: string): string => `Neue ${name}`,
  newPinLength: (name: string, minLength: number, maxLength: number): string =>
    `Die neue ${name} muss ${minLength} bis ${maxLength} Bytes lang sein`,
  newPinIsFactory: (name: string): string => `Die neue ${name} darf nicht die Werksvorgabe sein`,
  entriesDiffer: 'Die beiden Eingaben stimmen nicht überein',
  seedEntryTitle: 'Ihre Seed-Phrase',
  seedEntryExplanation:
    'Geben Sie die 24 Wörter der Reihe nach ein, eines pro Eingabe. Jeder Buchstabe erscheint als *.\n',
  seedWordPrompt: (position: number, count: number): string => `Wort ${position} von ${count}: `,
  seedWordLabel: 'Wort',
  invalidSeedPhrase:
    'Diese 24 Wörter sind keine gültige Seed-Phrase. Prüfen Sie das Papier und führen Sie setup erneut aus; es wurde ' +
    'nichts geschrieben.',
  seedWordUnknown: 'Dieses Wort ist falsch',
  passphraseTitle: 'Passphrase',
  passphraseExplanation: {
    seed:
      'Eine Passphrase ist erforderlich. Sie wird nie gespeichert, auch nicht auf der Karte: Wer nur das Papier mit den 24 Wörtern findet, kann damit nichts anfangen. Wenn Sie die Passphrase vergessen, ist das Backup wertlos.\n' +
      'Bewahren Sie sie getrennt von dem Papier mit den Wörtern auf.\n',
    restore:
      'Geben Sie die Passphrase ein, die Sie beim Erzeugen dieses Schlüssels verwendet haben. Eine andere Passphrase ergibt eine andere Adresse.\n' +
      'Nichts, was Sie hier eingeben, wird angezeigt.\n',
  },
  passphraseRequest: { prompt: 'Passphrase: ', repeatPrompt: 'Passphrase wiederholen: ', label: 'Passphrase' },
  passphraseLength: `Die Passphrase muss 1 bis ${PASSPHRASE_MAX_LENGTH} Bytes lang sein`,
  seedTitle: 'Wiederherstellungsphrase (24 Wörter)',
  seedNote:
    'Schreiben Sie diese 24 Wörter der Reihe nach auf Papier. Tippen Sie sie nie in einen Computer und fotografieren Sie sie nie.\n' +
    'Sie sind das einzige Backup der Schlüssel: Sie stellen sowohl die Ethereum- als auch die Bitcoin-Wallet wieder ' +
    'her. Der Bildschirm wird geleert, sobald Sie bestätigen.\n',
  seedGridMismatch: 'Das Seed-Raster passt nicht zu den Wörtern',
  settingsTitle: 'Karteneinstellungen (bis zum Ende wird nichts geschrieben)',
  writeTitle: 'Schreiben auf den YubiKey',
  pinOnceWillBeOn: 'PIN nur für eine Signatur gültig: wird eingeschaltet, sodass jede Signatur nach der PIN fragt',
  pinOnceAlreadyOn: 'PIN nur für eine Signatur gültig: bereits eingeschaltet',
  kdfWillBeOn: 'PIN-Hashing (KDF): wird eingeschaltet',
  kdfAlreadyOn: 'PIN-Hashing (KDF): bereits eingeschaltet',
  touchWillBeFixed:
    'Berührung für jede Signatur: wird auf fixed gesetzt (lässt sich nicht wieder ausschalten, ohne den Schlüssel zu löschen)',
  pinsWillBeSet: 'Admin-PIN und Benutzer-PIN: Sie setzen beide neu; die Werksvorgaben werden abgelehnt',
  resettingCodeWillBeReplaced:
    'Rücksetzcode: Der auf der Karte wird durch einen zufälligen ersetzt, den niemand kennt; danach kann nur ' +
    'noch die Admin-PIN die Benutzer-PIN entsperren',
  keyOriginTitle: 'Wo soll der Schlüssel erzeugt werden?',
  keyOriginOptions:
    '  1) Auf diesem Computer: Sie schreiben 24 Wörter auf und können den Schlüssel wiederherstellen, wenn der YubiKey verloren geht.\n' +
    '  2) Auf dem YubiKey: Der Schlüssel verlässt die Karte nie. Ein Backup ist nicht möglich; geht der YubiKey ' +
    'verloren, sind seine Schlüssel weg.\n' +
    '  3) Aus Ihrer Seed-Phrase wiederherstellen: einen mit Option 1 erzeugten Schlüssel aus seinen 24 Wörtern und der Passphrase zurückholen.\n',
  keyOriginPrompt: '1, 2 oder 3 wählen: ',
  noBackupQuestion: 'Den Schlüssel auf dem YubiKey erzeugen? Ein Backup ist nicht möglich.',
  addressTitle: 'Ihre Ethereum-Adresse',
  bitcoinAddressTitle: 'Ihre Bitcoin-Adresse',
  addressNote: {
    seed: 'Ihr Ethereum-Schlüssel ist multichain-fähig: Ihre Ethereum-Adresse ist auf jeder EVM-kompatiblen Chain dieselbe.',
    card: 'Ihr Ethereum-Schlüssel ist multichain-fähig: Ihre Ethereum-Adresse ist auf jeder EVM-kompatiblen Chain dieselbe.',
    restore:
      'Prüfen Sie, ob Ihre Ethereum-Adresse, die auf jeder EVM-kompatiblen Chain dieselbe ist, Ihre bisherige ist. Wenn ' +
      'nicht, weicht ein Wort oder die Passphrase ab: Verwenden Sie diese Karte nicht.',
  },
  stoppedAfterKey: (step: string, advice: string): string =>
    `Der Schlüssel ist auf der Karte, aber die Einrichtung ist bei „${step}“ stehen geblieben; ${advice}`,
  settingNotOn: (setting: string): string =>
    `Die Schlüssel sind vielleicht auf der Karte, aber „${setting}“ konnte nicht eingeschaltet werden; verwenden Sie ` +
    'diese Karte nicht. Bewahren Sie Ihre Seed-Phrase auf, falls Sie eine haben, und führen Sie setup erneut aus',
  failedStepAdvice: {
    fingerprint:
      'gpg und ykman zeigen den Slot vielleicht als leer oder mit dem alten Fingerabdruck an, obwohl ykwallet ' +
      'den Schlüssel verwenden kann; führen Sie setup nur dann erneut aus, wenn Sie einen neuen Schlüssel und eine neue ' +
      'Adresse akzeptieren',
    generationTime: 'das ist nur kosmetisch',
    authFingerprint:
      'gpg und ykman zeigen den Authentifizierungs-Slot vielleicht als leer oder mit dem alten Fingerabdruck an, obwohl ' +
      'ykwallet btc den Schlüssel verwenden kann; führen Sie setup nur dann erneut aus, wenn Sie neue Schlüssel und ' +
      'Adressen akzeptieren',
    authGenerationTime: 'das ist nur kosmetisch',
  },
  wipeWarningTitle: {
    lastTry: 'Letzter Versuch für die Admin-PIN: Eine falsche PIN löscht diese Karte',
    blocked: 'Admin-PIN gesperrt: Die Karte muss vor der weiteren Nutzung gelöscht werden',
  },
  wipeWarningListHead: 'Das Löschen der Karte:',
  wipeWarningItem: {
    ethereumKey: ['löscht den Ethereum-Schlüssel im Signatur-Slot'],
    bitcoinKey: ['löscht den Bitcoin-Schlüssel im Authentifizierungs-Slot'],
    remainingKeys: ['löscht alle anderen OpenPGP-Schlüssel'],
    otherKeys: ['löscht alle anderen OpenPGP-Schlüssel (Verschlüsselung und', 'Authentifizierung)'],
    allKeys: ['löscht alle OpenPGP-Schlüssel (Signatur, Verschlüsselung und', 'Authentifizierung)'],
    pins: ['setzt beide PINs auf die Werksvorgaben zurück'],
    configKey: [
      'löscht Ihre verschlüsselte Konfiguration: den Schlüssel auf',
      'der Karte und die Datei auf diesem Computer',
    ],
  },
  wipeQuestion: 'Die Karte jetzt löschen?',
  wrongAdminPin: 'Falsche Admin-PIN',
  adminTriesLabel: 'Verbleibende Versuche für die Admin-PIN',
  resetProgress: 'OpenPGP-Anwendung des YubiKeys wird gelöscht…',
  cardReset:
    'Der YubiKey wurde zurückgesetzt: Alle OpenPGP-Schlüssel darauf sind gelöscht, und beide PINs sind die ' +
    `Werksvorgaben (Benutzer ${DEFAULT_USER_PIN}, Admin ${DEFAULT_ADMIN_PIN}). Führen Sie ykwallet setup erneut aus, um ihn einzurichten.`,
  configDeleted:
    'Ihre alte Konfiguration war nicht mehr lesbar und wurde gelöscht, auch ein darin gespeicherter API-Schlüssel. Es gelten die Voreinstellungen, bis Sie Ihre Dienste und den API-Schlüssel erneut einstellen.',
  configNotDeleted: (reason: string): string =>
    `Ihre alte Konfiguration ist nicht mehr lesbar und konnte nicht gelöscht werden. Löschen Sie sie, bevor Sie diesen YubiKey verwenden: ${reason}`,
  resetRefused: 'Die Admin-PIN ist nicht gesperrt; die Karte wird nicht zurückgesetzt',
  resetStopped:
    'Das Zurücksetzen der Karte wurde abgebrochen, bevor etwas gelöscht wurde: Die Karte hat ihre Benutzer-PIN nicht wie ' +
    'erwartet gesperrt. Führen Sie ykwallet setup erneut aus, oder löschen Sie die Karte mit ykman openpgp reset',
  resetStoppedBecause: (stopped: string, reason: string): string => `${stopped} (${reason})`,
  resetUnfinished:
    'Das Zurücksetzen der Karte wurde nicht abgeschlossen; prüfen Sie die Karte mit ykman openpgp info, bevor Sie sie ' +
    'verwenden',
  summary: 'Einen YubiKey zum Signieren einrichten (schreibt auf die Karte)',
  mainnetAddress:
    'Diese Bitcoin-Adresse gilt für das Mainnet. Führen Sie für ein anderes Netzwerk ykwallet address aus.',
};
