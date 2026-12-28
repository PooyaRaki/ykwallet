/** The French text of the YubiKey device layer. */
export const FR = {
  notFound: 'Aucune YubiKey trouvée. Exécutez : gpgconf --kill scdaemon',
  noUsable: 'Aucune YubiKey utilisable trouvée. Si gpg est en cours d’exécution, exécutez : gpgconf --kill scdaemon',
  gone: (readerName: string): string => `La YubiKey du lecteur « ${readerName} » n’est plus connectée`,
  discoveredTitle: 'YubiKeys trouvées',
  usingTitle: 'YubiKey utilisée',
  unavailable: (reason: string): string => `indisponible : ${reason}`,
  emptySlotLabel: 'emplacement de signature vide',
  keyOnCardLabel: 'clé sur la carte',
  keyDetails: (serial: string, firmware: string): string => `n° de série ${serial}  firmware ${firmware}`,
  signerNotFound: (signer: string): string => `Aucune des YubiKeys trouvées n’a l’adresse de signataire ${signer}`,
  duplicateIdentity:
    'Deux appareils connectés indiquent le même numéro de série ou la même adresse ; opération refusée (contrefaçon ' +
    'possible)',
  singleKeyPrompt: (hint: string): string => `Utiliser cette YubiKey ? [${hint}] : `,
  selectKeyPrompt: (count: number): string => `Sélectionnez une YubiKey [1-${count}] : `,
  keyChoiceLabel: 'Choix de la YubiKey',
  noKeySelected: 'Aucune YubiKey sélectionnée',
  noCompliantKey:
    'Aucune YubiKey connectée ne respecte la politique de la carte ; la raison figure dans la liste ci-dessus',
  pinTriesLabel: 'Essais restants pour le code PIN',
  lastPinTryPrompt:
    'Il ne reste qu’un essai pour le code PIN : un code PIN incorrect le bloque. Tapez "yes" pour saisir le code PIN ' +
    '(toute autre réponse annule) : ',
  finalPinTryPrompt:
    'Il ne reste qu’un essai pour le code PIN, et le code PIN administrateur est bloqué : un code incorrect bloque le ' +
    'code PIN définitivement, et la carte, avec ses clés, ne pourra plus qu’être effacée. Tapez "yes" pour saisir le ' +
    'code PIN (toute autre réponse annule) : ',
  lastAdminPinTryPrompt:
    'Il ne reste qu’un essai pour le code PIN administrateur : un code incorrect le bloque définitivement, et la carte, ' +
    'avec ses clés, ne pourra plus qu’être effacée. Tapez "yes" pour saisir le code PIN administrateur (toute autre ' +
    'réponse annule) : ',
  pinNotBlocked: 'Le code PIN utilisateur de cette YubiKey n’est pas bloqué : il n’y a rien à débloquer',
  nothingToUnblock:
    'Aucune YubiKey connectée n’a de code PIN utilisateur à débloquer ici ; la raison figure dans la liste ci-dessus',
  lastPinTryAnswer: 'yes',
  lastPinTryLabel: 'Confirmation du dernier essai du code PIN',
  pinEntryAborted: 'Saisie du code PIN annulée par l’utilisateur',
  wrongPin: 'Code PIN incorrect',
  pinPrompt: 'Code PIN utilisateur de la YubiKey : ',
  pinLabel: 'Code PIN',
  touchRequest: 'Touchez votre YubiKey…',
  touchRequestOf: (index: number, total: number): string => `Touchez la YubiKey pour signer (${index} sur ${total})`,
  keyChanged: (readerName: string): string =>
    `La YubiKey du lecteur « ${readerName} » n’est pas celle sélectionnée (le numéro de série ou l’adresse a changé) ; opération interrompue`,
  configKeyReplace:
    'Cette YubiKey contient déjà une clé de configuration, peut-être celle d’une configuration sur un autre ordinateur. La remplacer (cette configuration ne pourra plus être lue) ?',
  configStartOver:
    'Cette YubiKey a été réinitialisée : la configuration sur cet ordinateur ne peut plus être lue. La supprimer et repartir des valeurs par défaut ?',
};
