import { PASSPHRASE_MAX_LENGTH } from '#src/modules/setup/setup.constants.ts';
import {
  PW3_MAX_LENGTH,
  PW3_MIN_LENGTH,
  DEFAULT_USER_PIN,
  DEFAULT_ADMIN_PIN,
} from '#src/core/openpgp/openpgp.constants.ts';

/** The French text of `ykwallet setup`. */
export const FR = {
  usage: 'Utilisation : ykwallet setup',
  help:
    'Utilisation : ykwallet setup\n' +
    '\n' +
    'Configure une YubiKey pour la signature : crée ses clés Ethereum et Bitcoin (à partir d’une nouvelle phrase de\n' +
    'récupération sur cet ordinateur, ou sur la YubiKey elle-même) ou les restaure à partir de leur phrase de\n' +
    'récupération, définit les codes PIN et la politique de signature, et affiche les deux adresses. La commande écrit\n' +
    'sur la carte, et ne remplace les clés déjà présentes (dans l’emplacement de signature ou d’authentification, y\n' +
    'compris une clé SSH ou GPG) qu’une fois que vous avez tapé overwrite.\n' +
    '\n' +
    'La commande n’utilise jamais le réseau.\n' +
    '\n' +
    'Options :\n' +
    '  -h, --help   Afficher cette aide',
  stderrRedirected:
    'ykwallet setup doit écrire dans un terminal, mais son stderr est redirigé vers un fichier ou un tube, où la phrase ' +
    'de récupération se retrouverait ; relancez-le sans rediriger stderr',
  keyChanged: (readerName: string): string =>
    `La YubiKey du lecteur « ${readerName} » n’est pas celle sélectionnée (le numéro de série a changé) ; elle ne sera pas configurée`,
  aborted: 'Configuration annulée par l’utilisateur',
  answerLabel: 'Réponse',
  confirmationLabel: 'Confirmation',
  writeStep: {
    verifyAdminPin: {
      name: 'vérification du code PIN administrateur',
      progress: 'Vérification du code PIN administrateur…',
    },
    kdf: { name: 'hachage du code PIN (KDF)', progress: 'Activation du hachage du code PIN (KDF)…' },
    userPin: { name: 'nouveau code PIN utilisateur', progress: 'Définition du nouveau code PIN utilisateur…' },
    adminPin: {
      name: 'nouveau code PIN administrateur',
      progress: 'Définition du nouveau code PIN administrateur…',
    },
    verifyNewAdminPin: {
      name: 'vérification du nouveau code PIN administrateur',
      progress: 'Vérification du nouveau code PIN administrateur…',
    },
    attributes: { name: 'attributs des clés', progress: 'Écriture des attributs des clés…' },
    keyImport: { name: 'importation de la clé', progress: 'Importation de la clé…' },
    keyGeneration: { name: 'génération de la clé', progress: 'Génération de la clé sur la YubiKey…' },
    fingerprint: { name: 'empreinte', progress: 'Écriture de l’empreinte de la clé…' },
    generationTime: { name: 'date de génération', progress: 'Écriture de la date de génération de la clé…' },
    authFingerprint: {
      name: 'empreinte de la clé Bitcoin',
      progress: 'Écriture de l’empreinte de la clé Bitcoin…',
    },
    authGenerationTime: {
      name: 'date de génération de la clé Bitcoin',
      progress: 'Écriture de la date de génération de la clé Bitcoin…',
    },
    touch: { name: 'politique de toucher', progress: 'Réglage de la politique de toucher sur fixed…' },
    authTouch: {
      name: 'politique de toucher de la clé Bitcoin',
      progress: 'Réglage de la politique de toucher de la clé Bitcoin sur fixed…',
    },
    resettingCode: {
      name: 'code de réinitialisation',
      progress: 'Remplacement du code de réinitialisation par un code inconnu…',
    },
    pinOnce: {
      name: 'code PIN pour une seule signature',
      progress: 'Limitation de la validité du code PIN à une seule signature…',
    },
  },
  stoppedAt: (step: string, reason: string, pins: string): string =>
    `La configuration s’est arrêtée à l’étape « ${step} » : ${reason}. ${pins}`,
  notWritten: (step: string, reason: string): string => `Échec de l’écriture de « ${step} » : ${reason}`,
  pinsUnchanged: 'Les codes PIN de la carte sont inchangés, et aucune clé n’a été écrite.',
  pinsFactory: `Les codes PIN sont maintenant ceux d’usine (utilisateur ${DEFAULT_USER_PIN}, administrateur ${DEFAULT_ADMIN_PIN}), et aucune clé n’a été écrite.`,
  pinsChanged: (user: string, admin: string): string =>
    `Code PIN utilisateur : ${user} ; code PIN administrateur : ${admin} ; aucune clé n’a été écrite.`,
  pinsUncertain: (failed: string, worked: string): string =>
    `La carte n’a pas confirmé cette étape. Si elle n’a pas eu lieu : ${failed} Si elle a eu lieu : ${worked}`,
  oldResettingCode: 'L’ancien code de réinitialisation fonctionne peut-être encore.',
  pinState: {
    user: { unchanged: 'inchangé', factory: `celui d’usine, ${DEFAULT_USER_PIN}`, new: 'le nouveau' },
    admin: { unchanged: 'inchangé', factory: `celui d’usine, ${DEFAULT_ADMIN_PIN}`, new: 'le nouveau' },
  },
  keyAbandoned: {
    seed: 'Aucune clé n’a été écrite. Détruisez la phrase de récupération que vous avez notée ; elle n’est sur aucune carte.',
    restore:
      'Aucune clé n’a été écrite. Conservez votre phrase de récupération : elle reste la sauvegarde de cette clé.',
    card:
      'La génération de la clé ne s’est pas terminée. Il se peut que la carte ne contienne aucune clé, ou qu’elle ' +
      'contienne une nouvelle clé qu’elle n’a pas pu communiquer ; ne l’utilisez pas avant d’avoir exécuté à nouveau setup.',
  },
  keyPartlyWritten: {
    seed:
      'La clé Bitcoin n’a pas pu être écrite, mais la nouvelle clé Ethereum est peut-être déjà sur la carte. Conservez ' +
      'la phrase de récupération que vous avez notée, et exécutez à nouveau setup (option 3) avant d’utiliser cette ' +
      'carte.',
    restore:
      'La clé Bitcoin n’a pas pu être écrite, mais la clé Ethereum est peut-être déjà sur la carte. Conservez votre ' +
      'phrase de récupération, et exécutez à nouveau setup (option 3) avant d’utiliser cette carte.',
  },
  keyMismatch: {
    seed:
      'La clé présente sur la carte ne correspond pas à la clé générée. Détruisez la phrase de récupération que vous ' +
      'avez notée, et n’utilisez pas cette carte avant d’avoir exécuté à nouveau setup.',
    restore:
      'La clé présente sur la carte ne correspond pas à la clé restaurée. Conservez votre phrase de récupération, et ' +
      'n’utilisez pas cette carte avant d’avoir exécuté à nouveau setup.',
    card:
      'La clé présente sur la carte ne correspond pas à celle que la carte a générée. N’utilisez pas cette carte avant ' +
      'd’avoir exécuté à nouveau setup.',
  },
  overwriteAnswer: 'overwrite',
  overwritePrompt: 'Tapez "overwrite" pour détruire ces clés et continuer (toute autre réponse annule) : ',
  overwriteTitle: 'Setup va détruire les clés de cette carte',
  overwriteListHead: 'Actuellement sur la carte :',
  overwriteItem: {
    ethereum: [
      'Clé Ethereum : les comptes qui en dépendent sont perdus',
      'sur toutes les chaînes EVM si vous ne conservez pas sa',
      'phrase de récupération.',
    ],
    bitcoin: ['Clé Bitcoin : ses fonds sont perdus si vous ne', 'conservez pas sa phrase de récupération.'],
    otherAuthentication: ['Une autre clé dans l’emplacement d’authentification,', 'comme une clé SSH ou GPG.'],
  },
  cannotBeUndone: 'Cette action est irréversible.',
  seedDoneAnswer: 'done',
  seedDonePrompt: 'Tapez "done" une fois les 24 mots notés sur papier : ',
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
  entriesDiffer: 'Les deux saisies ne correspondent pas',
  seedEntryTitle: 'Votre phrase de récupération',
  seedEntryExplanation: 'Tapez les 24 mots dans l’ordre, un par invite. Chaque lettre s’affiche sous la forme *.\n',
  seedWordPrompt: (position: number, count: number): string => `Mot ${position} sur ${count} : `,
  seedWordLabel: 'Mot',
  invalidSeedPhrase:
    'Ces 24 mots ne forment pas une phrase de récupération valide. Vérifiez le papier et exécutez à nouveau setup ; ' +
    'rien n’a été écrit.',
  seedWordUnknown: 'Ce mot est incorrect',
  passphraseTitle: 'Phrase de passe',
  passphraseExplanation: {
    seed:
      'Une phrase de passe est obligatoire. Elle n’est jamais enregistrée, pas même sur la carte : grâce à elle, les 24 mots seuls sont inutilisables, et si vous l’oubliez, la sauvegarde ne vaut plus rien.\n' +
      'Conservez-la séparément du papier où figurent les mots.\n',
    restore:
      'Tapez la phrase de passe que vous avez utilisée lors de la création de cette clé. Une phrase de passe différente donne une adresse différente.\n' +
      'Rien de ce que vous tapez ici n’est affiché.\n',
  },
  passphraseRequest: {
    prompt: 'Phrase de passe : ',
    repeatPrompt: 'Répétez la phrase de passe : ',
    label: 'Phrase de passe',
  },
  passphraseLength: `La phrase de passe doit comporter de 1 à ${PASSPHRASE_MAX_LENGTH} octets`,
  seedTitle: 'Phrase de récupération (24 mots)',
  seedNote:
    'Notez ces 24 mots sur papier, dans l’ordre. Ne les tapez jamais sur un ordinateur et ne les photographiez jamais.\n' +
    'Ils sont la seule sauvegarde des clés : ils restaurent à la fois le portefeuille Ethereum et le portefeuille ' +
    'Bitcoin. L’écran est effacé dès que vous confirmez.\n',
  seedGridMismatch: 'La grille de la phrase de récupération ne correspond pas aux mots',
  settingsTitle: 'Paramètres de la carte (rien n’est écrit avant la fin)',
  writeTitle: 'Écriture sur la YubiKey',
  pinOnceWillBeOn:
    'Code PIN valable pour une seule signature : sera activé, donc chaque signature demandera le code PIN',
  pinOnceAlreadyOn: 'Code PIN valable pour une seule signature : déjà activé',
  kdfWillBeOn: 'Hachage du code PIN (KDF) : sera activé',
  kdfAlreadyOn: 'Hachage du code PIN (KDF) : déjà activé',
  touchWillBeFixed:
    'Toucher pour chaque signature : sera réglé sur fixed (impossible à désactiver ensuite sans supprimer la clé)',
  pinsWillBeSet: 'Codes PIN administrateur et utilisateur : vous devrez redéfinir les deux ; ceux d’usine sont refusés',
  resettingCodeWillBeReplaced:
    'Code de réinitialisation : celui de la carte sera remplacé par un code aléatoire que personne ne connaît ; ' +
    'ensuite, seul le code PIN administrateur pourra débloquer le code PIN utilisateur',
  keyOriginTitle: 'Où la clé doit-elle être créée ?',
  keyOriginOptions:
    '  1) Sur cet ordinateur : vous notez 24 mots et pouvez restaurer la clé si la YubiKey est perdue.\n' +
    '  2) Sur la YubiKey : la clé ne quitte jamais la carte. Elle ne peut pas être sauvegardée ; si la YubiKey est ' +
    'perdue, ses clés le sont aussi.\n' +
    '  3) Restaurer à partir de votre phrase de récupération : remettre une clé créée avec l’option 1, à partir de ses 24 mots et de sa phrase de passe.\n',
  keyOriginPrompt: 'Choisissez 1, 2 ou 3 : ',
  noBackupQuestion: 'Générer la clé sur la YubiKey ? Elle ne peut pas être sauvegardée.',
  addressTitle: 'Votre adresse Ethereum',
  bitcoinAddressTitle: 'Votre adresse Bitcoin',
  addressNote: {
    seed: 'Votre clé Ethereum est multichaîne : votre adresse Ethereum est la même sur toutes les chaînes compatibles EVM.',
    card: 'Votre clé Ethereum est multichaîne : votre adresse Ethereum est la même sur toutes les chaînes compatibles EVM.',
    restore:
      'Vérifiez que votre adresse Ethereum, la même sur toutes les chaînes compatibles EVM, est celle que vous aviez déjà. Si ' +
      'ce n’est pas le cas, un mot ou la phrase de passe diffère : n’utilisez pas cette carte.',
  },
  stoppedAfterKey: (step: string, advice: string): string =>
    `La clé est sur la carte, mais la configuration s’est arrêtée à l’étape « ${step} » ; ${advice}`,
  settingNotOn: (setting: string): string =>
    `Les clés sont peut-être sur la carte, mais « ${setting} » n’a pas pu être activé ; n’utilisez pas cette carte. ` +
    'Conservez votre phrase de récupération, si vous en avez une, et exécutez à nouveau setup',
  failedStepAdvice: {
    fingerprint:
      'gpg et ykman peuvent afficher l’emplacement comme vide ou avec l’ancienne empreinte, bien que ykwallet ' +
      'puisse utiliser la clé ; n’exécutez à nouveau setup que si vous acceptez une nouvelle clé et une nouvelle adresse',
    generationTime: 'c’est purement cosmétique',
    authFingerprint:
      'gpg et ykman peuvent afficher l’emplacement d’authentification comme vide ou avec l’ancienne empreinte, bien que ' +
      'ykwallet btc puisse utiliser la clé ; n’exécutez à nouveau setup que si vous acceptez de nouvelles clés et adresses',
    authGenerationTime: 'c’est purement cosmétique',
  },
  wipeWarningTitle: {
    lastTry: 'Dernier essai du code PIN administrateur : un code PIN incorrect efface cette carte',
    blocked: 'Code PIN administrateur bloqué : la carte doit être effacée pour être réutilisée',
  },
  wipeWarningListHead: 'Effacer la carte :',
  wipeWarningItem: {
    ethereumKey: ['supprime la clé Ethereum de l’emplacement de signature'],
    bitcoinKey: ['supprime la clé Bitcoin de l’emplacement d’authentification'],
    remainingKeys: ['supprime toutes les autres clés OpenPGP'],
    otherKeys: ['supprime toutes les autres clés OpenPGP (chiffrement et', 'authentification)'],
    allKeys: ['supprime toutes les clés OpenPGP (signature, chiffrement', 'et authentification)'],
    configKey: ['supprime votre configuration chiffrée : la clé sur la carte', 'et le fichier sur cet ordinateur'],
    pins: ['réinitialise les deux codes PIN aux valeurs d’usine'],
  },
  wipeQuestion: 'Effacer la carte maintenant ?',
  wrongAdminPin: 'Code PIN administrateur incorrect',
  adminTriesLabel: 'Essais restants pour le code PIN administrateur',
  resetProgress: 'Effacement de l’application OpenPGP de la YubiKey…',
  cardReset:
    'La YubiKey a été réinitialisée : toutes les clés OpenPGP qu’elle contenait ont disparu et les deux codes PIN sont ' +
    `ceux d’usine (utilisateur ${DEFAULT_USER_PIN}, administrateur ${DEFAULT_ADMIN_PIN}). Exécutez à nouveau ykwallet setup pour la configurer.`,
  configDeleted:
    'Votre ancienne configuration ne pouvait plus être lue et a été supprimée, avec la clé API qu’elle contenait éventuellement. Les valeurs par défaut s’appliquent jusqu’à ce que vous définissiez à nouveau vos services et la clé API.',
  configNotDeleted: (reason: string): string =>
    `Votre ancienne configuration ne peut plus être lue et n’a pas pu être supprimée. Supprimez-la avant d’utiliser cette YubiKey : ${reason}`,
  resetRefused: 'Le code PIN administrateur n’est pas bloqué ; la carte ne sera pas réinitialisée',
  resetStopped:
    'La réinitialisation de la carte s’est arrêtée avant toute suppression : la carte n’a pas bloqué son code PIN ' +
    'utilisateur comme prévu. Exécutez à nouveau ykwallet setup pour réessayer, ou effacez la carte avec ykman openpgp ' +
    'reset',
  resetStoppedBecause: (stopped: string, reason: string): string => `${stopped} (${reason})`,
  resetUnfinished:
    'La réinitialisation de la carte ne s’est pas terminée ; vérifiez la carte avec ykman openpgp info avant de ' +
    'l’utiliser',
  summary: 'Configurer une YubiKey pour la signature (écrit sur la carte)',
  mainnetAddress: 'Cette adresse Bitcoin est celle du mainnet. Pour un autre réseau, exécutez ykwallet address.',
};
