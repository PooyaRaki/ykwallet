import { PW3_MAX_LENGTH, PW3_MIN_LENGTH } from '#src/core/openpgp/openpgp.constants.ts';

/** The French text of a YubiKey's OpenPGP card. */
export const FR = {
  emptySlot: 'L’emplacement de signature est vide (exécutez d’abord ykwallet setup)',
  notEthereumKey:
    'L’emplacement de signature de cette YubiKey contient une clé qui n’est pas une clé Ethereum (une clé GPG, par ' +
    'exemple). Exécutez ykwallet setup pour la remplacer par votre clé Ethereum.',
  emptyBitcoinSlot:
    'Cette YubiKey n’a pas de clé Bitcoin. Exécutez à nouveau ykwallet setup avec votre phrase de récupération pour ' +
    'l’ajouter.',
  notBitcoinKey:
    'L’emplacement d’authentification de cette YubiKey contient une clé qui n’est pas une clé Bitcoin (une clé SSH ou ' +
    'GPG, par exemple). Exécutez ykwallet setup pour la remplacer par votre clé Bitcoin.',
  bitcoinSignatureMismatch: 'La signature de la YubiKey ne correspond pas à sa clé Bitcoin ; rien n’a été envoyé',
  notYubiKey: 'La carte n’est pas une YubiKey (GET VERSION refusé)',
  kdfMissing: 'La carte n’a pas communiqué ses paramètres KDF ; le code PIN ne sera pas envoyé',
  kdfReadFailed: (reason: string): string => `Échec de la lecture des paramètres KDF : ${reason}`,
  firmwareContext: 'version du firmware',
  oldFirmware: (version: string, minimum: string): string =>
    `Le firmware ${version} est vulnérable à EUCLEAK (YSA-2024-03) : la clé de signature peut être extraite en cas ` +
    `d’accès physique ; utilisez une YubiKey dotée du firmware ${minimum} ou d’une version ultérieure`,
  touchPolicy: (policy: string): string =>
    `La politique de toucher pour les signatures est ${policy} : chaque signature doit exiger un toucher (réglez-la sur on ou fixed)`,
  authenticationTouchPolicy: (policy: string): string =>
    `La politique de toucher de la clé Bitcoin est ${policy} : chaque signature doit exiger un toucher (réglez-la sur on ou fixed)`,
  pinValidForMany:
    'Le code PIN reste valable pour plusieurs signatures : faites en sorte qu’il ne soit valable que pour une seule',
  kdfOff:
    'Le hachage du code PIN (KDF) est désactivé : le code PIN circule en clair sur l’USB ; activez-le avec gpg ' +
    '--card-edit, puis admin et kdf-setup, et définissez de nouveaux codes PIN juste après (kdf-setup les réinitialise)',
  policyRefused: (violations: string): string => `politique de la carte : ${violations}`,
  oldFirmwareOverrideHint: ' (pour passer outre, utilisez --i-accept-old-firmware)',
  pinBlocked:
    'Le code PIN utilisateur est bloqué ; débloquez-le avec le code PIN administrateur : exécutez ykwallet config ' +
    'unblock-pin',
  pinBlockedKdfOff:
    'Le code PIN utilisateur est bloqué, et ykwallet ne peut pas le débloquer car le hachage du code PIN (KDF) est ' +
    'désactivé ; débloquez-le avec le code PIN administrateur : gpg --card-edit, puis admin, passwd et l’option 2 (les ' +
    'deux codes PIN circulent en clair sur l’USB)',
  adminPinBlocked:
    'Le code PIN administrateur est bloqué, il est donc possible que quelqu’un ait essayé de le deviner ; la carte ne ' +
    'peut plus qu’être effacée : exécutez ykwallet setup, qui propose de l’effacer',
  bothPinsBlocked:
    'Les codes PIN utilisateur et administrateur sont tous deux bloqués ; la carte ne peut plus qu’être effacée : ' +
    'exécutez ykwallet setup, qui propose de l’effacer',
  adminPinPrompt: 'Code PIN administrateur de la YubiKey : ',
  adminPinLabel: 'Code PIN administrateur',
  adminPinLength: `Le code PIN administrateur doit comporter de ${PW3_MIN_LENGTH} à ${PW3_MAX_LENGTH} octets`,
  pinName: { user: 'code PIN utilisateur', admin: 'code PIN administrateur' },
  newPinPrompt: (name: string): string => `Nouveau ${name} : `,
  newPinRepeatPrompt: (name: string): string => `Répétez le nouveau ${name} : `,
  newPinLabel: (name: string): string => `Nouveau ${name}`,
  newPinLength: (name: string, minLength: number, maxLength: number): string =>
    `Le nouveau ${name} doit comporter de ${minLength} à ${maxLength} octets`,
  newPinIsFactory: (name: string): string => `Le nouveau ${name} ne doit pas être celui d’usine`,
  wrongAdminPin: 'Code PIN administrateur incorrect',
  adminTriesLabel: 'Essais restants pour le code PIN administrateur',
};
