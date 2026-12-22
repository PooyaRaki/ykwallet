/** The French text of `ykwallet update`. */
export const FR = {
  usage: 'Utilisation : ykwallet update',
  help:
    'Utilisation : ykwallet update\n' +
    '\n' +
    'Affiche la dernière version de ykwallet sur npm et, une fois que vous avez répondu y, l’installe avec npm install\n' +
    '--global. Une copie qui n’a pas été installée de cette façon n’est pas modifiée. La YubiKey n’est pas utilisée.\n' +
    'Mode en ligne uniquement.\n' +
    '\n' +
    'Options :\n' +
    '  -h, --help   Afficher cette aide',
  summary: 'Mettre à jour ykwallet vers sa dernière version (en ligne)',
  noArguments: (usage: string): string => `ykwallet update n’accepte aucun argument. ${usage}`,
  notPublished: 'ykwallet n’a encore aucune version publiée sur npm',
  refused: (status: number): string => `Le registre npm a répondu HTTP ${status}. Réessayez plus tard.`,
  notJson: 'Le registre npm n’a pas répondu en JSON',
  releaseContext: 'dernière version du registre npm',
  installedLine: (version: string): string => `Installée : ${version}`,
  latestLine: (version: string, days: number): string =>
    `Dernière :  ${version} (publiée il y a ${days} ${days < 2 ? 'jour' : 'jours'})`,
  releaseLine: (url: string): string => `Page :      ${url}`,
  freshRelease:
    'Cette version a été publiée il y a moins de 7 jours. Attendre quelques jours laisse à d’autres le temps d’y trouver des problèmes.',
  installQuestion: (version: string): string => `Installer ${version} avec npm ?`,
  aborted: 'Pas de mise à jour : rien n’a été installé',
  upToDate: (version: string): string => `ykwallet ${version} est à jour`,
  updated: (before: string, after: string): string => `ykwallet a été mis à jour de ${before} vers ${after}`,
  verifyHint: (url: string): string =>
    `npm ne vérifie pas qui a compilé une version. Pour la vérifier, consultez : ${url}`,
  notGlobal: (command: string): string =>
    `Cette copie de ykwallet ne se trouve pas dans le dossier global du npm de votre PATH ; elle ne peut donc pas se mettre à jour elle-même. Mettez-la à jour de la façon dont vous l’avez installée (git pull pour un clone), ou installez la version publiée avec ce npm : ${command}`,
  needsNewerNode: (version: string, minimum: string, current: string): string =>
    `ykwallet ${version} nécessite Node.js ${minimum} ou une version ultérieure, et ceci est Node.js ${current}. Installez une version plus récente de Node.js, puis faites la mise à jour.`,
  notInstalled: (version: string): string =>
    `npm a terminé, mais ykwallet ${version} n’est pas installé. Vérifiez avec : ykwallet --version`,
  manifestContext: 'package.json',
};
