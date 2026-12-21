/** The German text of `ykwallet completion`. */
export const DE = {
  summary: 'Tab-Vervollständigung einrichten',
  usage: 'Aufruf: ykwallet completion install [zsh | bash]',
  help:
    'Aufruf: ykwallet completion install [zsh | bash]\n' +
    '\n' +
    'Richtet die Tab-Vervollständigung für Ihre Shell ein oder für die, die Sie angeben. Der Befehl zeigt die Zeile,\n' +
    'die er in die Startdatei der Shell (etwa ~/.zshrc) einträgt, und fügt sie hinzu, nachdem Sie mit y geantwortet\n' +
    'haben. Sonst ändert sich nichts in der Datei. Um es rückgängig zu machen, entfernen Sie diese Zeile.\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  installSummary: 'Tab-Vervollständigung für zsh oder bash einrichten',
  oneShell: (usage: string): string => `Höchstens eine Shell erwartet. ${usage}`,
  shellFormat: 'muss zsh oder bash sein',
  environmentContext: 'Umgebung',
  unknownShell:
    'Die Tab-Vervollständigung funktioniert in zsh und bash, und Ihre Shell scheint keine davon zu sein. Um sie für eine einzurichten, führen Sie aus: ykwallet completion install zsh (oder bash)',
  notOnWindows: 'Die Tab-Vervollständigung funktioniert in zsh und bash, nur unter Linux und macOS',
  noScript: (path: string): string =>
    `Diese Kopie von ykwallet hat kein Vervollständigungsskript (${path}). Führen Sie in einem Klon zuerst yarn build aus.`,
  plan: (startupFile: string, line: string): string =>
    `Diese Zeile wird am Ende von ${startupFile} hinzugefügt:\n\n${line}\n`,
  question: 'Hinzufügen?',
  aborted: 'Die Tab-Vervollständigung wurde nicht eingerichtet: Es wurde nichts geändert',
  installed: (shell: string, startupFile: string): string =>
    `Die Tab-Vervollständigung für ${shell} ist in ${startupFile} eingerichtet. Öffnen Sie ein neues Terminal, um sie zu verwenden.`,
  alreadyInstalled: (shell: string, startupFile: string): string =>
    `Die Tab-Vervollständigung für ${shell} ist in ${startupFile} bereits eingerichtet. Wenn Tab nicht funktioniert, öffnen Sie ein neues Terminal.`,
};
