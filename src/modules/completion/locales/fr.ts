/** The French text of `ykwallet completion`. */
export const FR = {
  summary: 'Configurer la complétion avec Tab',
  usage: 'Utilisation : ykwallet completion install [zsh | bash]',
  help:
    'Utilisation : ykwallet completion install [zsh | bash]\n' +
    '\n' +
    'Configure la complétion avec Tab pour votre shell, ou pour celui que vous indiquez. La commande affiche la ligne\n' +
    'qu’elle ajoute au fichier de démarrage du shell (par exemple ~/.zshrc) et l’ajoute une fois que vous avez répondu\n' +
    'y. Rien d’autre ne change dans le fichier. Pour revenir en arrière, supprimez cette ligne.\n' +
    '\n' +
    'Options :\n' +
    '  -h, --help   Afficher cette aide',
  installSummary: 'Configurer la complétion avec Tab pour zsh ou bash',
  oneShell: (usage: string): string => `Un seul shell attendu au maximum. ${usage}`,
  shellFormat: 'doit être zsh ou bash',
  environmentContext: 'variables d’environnement',
  unknownShell:
    'La complétion avec Tab fonctionne dans zsh et bash, et votre shell ne semble être ni l’un ni l’autre. Pour la configurer pour l’un d’eux, exécutez : ykwallet completion install zsh (ou bash)',
  notOnWindows: 'La complétion avec Tab fonctionne dans zsh et bash, sous Linux et macOS uniquement',
  noScript: (path: string): string =>
    `Cette copie de ykwallet n’a pas de script de complétion (${path}). Dans un clone, exécutez d’abord yarn build.`,
  plan: (startupFile: string, line: string): string =>
    `Cette ligne sera ajoutée à la fin de ${startupFile} :\n\n${line}\n`,
  question: 'L’ajouter ?',
  aborted: 'La complétion avec Tab n’a pas été configurée : rien n’a été modifié',
  installed: (shell: string, startupFile: string): string =>
    `La complétion avec Tab pour ${shell} est configurée dans ${startupFile}. Ouvrez un nouveau terminal pour l’utiliser.`,
  alreadyInstalled: (shell: string, startupFile: string): string =>
    `La complétion avec Tab pour ${shell} est déjà configurée dans ${startupFile}. Si Tab ne fonctionne pas, ouvrez un nouveau terminal.`,
};
