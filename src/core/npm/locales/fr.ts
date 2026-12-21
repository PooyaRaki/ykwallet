/** The French text of running npm. */
export const FR = {
  noGlobalFolder:
    'npm n’a pas indiqué où il installe les paquets globaux. Vérifiez que npm est installé et fonctionne, puis réessayez.',
  invalidVersion: 'La version à installer n’est pas une version publiée (major.minor.patch)',
  installFailed: (command: string): string =>
    `npm n’a pas pu installer la mise à jour ; sa sortie figure ci-dessus. Pour l’installer manuellement, exécutez : ${command}`,
};
