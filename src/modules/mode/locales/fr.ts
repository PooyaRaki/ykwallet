/** The French text of `ykwallet mode`. */
export const FR = {
  usage: 'Utilisation : ykwallet mode [offline | online]',
  help:
    'Utilisation : ykwallet mode [offline | online]\n' +
    '\n' +
    'Affiche ou modifie l’autorisation donnée à ykwallet de contacter les services Safe. Sans argument, la commande\n' +
    'affiche le mode.\n' +
    '\n' +
    '  offline   Hors ligne, le mode par défaut. Rien n’est envoyé sur le réseau : signez le JSON de transaction que\n' +
    '            vous avez créé, et transférez vous-même la signature. ykwallet safe fetch, ykwallet safe push et la\n' +
    '            signature à partir d’un safeTxHash sont refusés.\n' +
    '  online    En ligne. ykwallet safe fetch, ykwallet safe push et ykwallet safe sign <safeTxHash> utilisent les\n' +
    '            services Safe. Un service qui n’est pas encore défini vous est demandé la première fois qu’une\n' +
    '            commande en a besoin. ykwallet setup est refusé : il ne s’exécute que hors ligne.\n' +
    '\n' +
    'Le mode est enregistré dans ~/.config/ykwallet/config.json (voir docs/services.md).\n' +
    '\n' +
    'Options :\n' +
    '  -h, --help   Afficher cette aide',
  oneMode: (usage: string): string => `Un seul mode attendu au maximum. ${usage}`,
  offline: 'ykwallet est hors ligne : il ne contacte jamais les services Safe. Changez avec : ykwallet mode online',
  online: 'ykwallet est en ligne : il peut contacter les services Safe. Changez avec : ykwallet mode offline',
  saved: (path: string): string => `Enregistré dans ${path}`,
  summary: 'Afficher le mode, ou basculer entre hors ligne et en ligne',
};
