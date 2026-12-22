import type { PcscPlatform } from '#src/core/pcsc/pcsc.types.ts';

/** The French text of the PC/SC transport. */
export const FR = {
  unsupportedPlatform: (platform: string, arch: string): string =>
    `Les cartes à puce ne sont pas prises en charge sur ${platform} ${arch} : uniquement sous Linux, macOS et Windows, sur x64 ou arm64`,
  libraryMissing: (platform: PcscPlatform): string =>
    platform === 'linux'
      ? 'Bibliothèque PC/SC introuvable : installez pcscd (sudo apt install pcscd)'
      : `Bibliothèque PC/SC introuvable : ${platform === 'darwin' ? 'le framework PCSC' : 'winscard.dll'} manque sur le système`,
  noService:
    'Le service de carte à puce n’est pas en cours d’exécution : sous Linux, exécutez sudo systemctl enable --now ' +
    'pcscd.socket ; sous Windows, démarrez le service Carte à puce (Smart Card)',
  securityViolation:
    'L’accès au service de carte à puce a été refusé (sous Linux, vérifiez les règles polkit de pcscd)',
  notConnected: 'Lecteur de cartes non connecté',
  malformedMessage: 'Le worker de carte à puce a envoyé un message mal formé',
  unexpectedReply: 'Le worker de carte à puce a renvoyé une réponse inattendue',
  failed: (operation: string, code: string): string => `Échec de ${operation} : ${code}`,
};
