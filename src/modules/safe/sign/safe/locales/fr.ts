import { MAX_MULTISEND_TRANSACTIONS, MAX_TRANSACTION_JSON_BYTES } from '#src/modules/safe/sign/safe/safe.constants.ts';

/** The French text of the Safe transaction. */
export const FR = {
  transactionTitle: 'Transaction Safe à signer (vérifiez chaque ligne ; montants avec un point décimal)',
  field: {
    chain: 'Chaîne',
    safe: 'Safe',
    nonce: 'Nonce',
    to: 'À',
    value: 'Valeur',
    operation: 'Opération',
    data: 'Données',
    call: 'Appel',
    dataHex: 'Données (hex)',
    signer: 'Signataire',
  },
  unknownChain: 'chaîne inconnue',
  unknownCurrency: 'unités natives',
  safeVersion: (version: string): string => `Safe ${version}`,
  byteCount: (count: number): string => `${count} octets`,
  bytesNotShown: (count: number): string => `${count} octets non affichés`,
  noCall: 'aucun (pas de calldata)',
  multiSendCall: (count: number, label: string): string => `MultiSend avec ${count} transactions (${label})`,
  innerTransaction: (operation: string, target: string, value: string, dataBytes: number): string =>
    `${operation} vers ${target}, valeur ${value}, données ${dataBytes} octets`,
  unknownCall: (selectorNote: string, reason: string): string => `inconnu${selectorNote} : ${reason}`,
  selectorNote: (selector: string): string => ` (sélecteur ${selector})`,
  selfTargetNote: '(encodée 0x0 = le Safe lui-même)',
  zeroTargetNote: '(l’adresse zéro : ce MultiSend ne la redirige pas vers le Safe)',
  calldataTooShort: 'le calldata est plus court qu’un sélecteur de fonction',
  unknownSelector: 'sélecteur de fonction inconnu',
  nonCanonicalArguments: 'les arguments ne sont pas un encodage ABI canonique pour ce sélecteur',
  multiSendNotRun: 'multiSend ne s’exécute en tant que Safe qu’au moyen d’un DELEGATECALL vers un MultiSend canonique',
  noWarnings: 'Avertissements : aucun',
  warningPrefix: 'AVERTISSEMENT : ',
  configChange: new Map([
    ['addOwnerWithThreshold', 'ajoute un propriétaire du Safe et modifie le seuil'],
    ['removeOwner', 'retire un propriétaire du Safe et modifie le seuil'],
    ['swapOwner', 'remplace un propriétaire du Safe'],
    ['changeThreshold', 'modifie le seuil du Safe'],
    ['enableModule', 'active un module du Safe, qui peut exécuter n’importe quelle transaction sans les propriétaires'],
    ['disableModule', 'désactive un module du Safe'],
    ['setGuard', 'définit le guard du Safe, qui peut bloquer toutes les transactions futures'],
    [
      'setModuleGuard',
      'définit le guard des modules du Safe, qui peut bloquer ou autoriser chaque transaction future des modules',
    ],
    ['setFallbackHandler', 'définit le fallback handler du Safe, qui traite tout appel que le Safe ne connaît pas'],
  ]),
  configChangeWarning: (name: string, effect: string): string =>
    `Modification de la configuration du Safe : ${name} ${effect}`,
  unlimitedApproval: (spender: string, amount: bigint, token: string): string =>
    `Approbation illimitée ou excessive : ${spender} peut dépenser ${amount} unités de ${token}`,
  innerWarning: (number: number, warning: string): string => `MultiSend #${number} : ${warning}`,
  unknownCalldata: (selector: string): string =>
    `Calldata inconnu (sélecteur ${selector}) : cet outil ne peut pas montrer ce que fait l’appel`,
  noSelector: 'aucun',
  selfCall: 'La transaction appelle le Safe lui-même (une modification de la configuration du Safe)',
  gasPriceWarning: (gasPrice: bigint): string =>
    `gasPrice non nul (${gasPrice}) : le Safe verse à l’exécutant un remboursement de gas, ce qui peut vider les fonds`,
  gasTokenWarning: (token: string): string =>
    `gasToken non nul (${token}) : le remboursement de gas est versé dans ce jeton`,
  refundReceiverWarning: (receiver: string): string =>
    `refundReceiver non nul (${receiver}) : le remboursement de gas va à cette adresse au lieu de l’exécutant`,
  delegateCallTarget: (to: string): string =>
    `DELEGATECALL vers ${to} refusé : seuls les contrats Safe canoniques MultiSend et MultiSendCallOnly peuvent être ` +
    'appelés par DELEGATECALL, car le code de la cible s’exécute en tant que Safe et peut en prendre le contrôle',
  delegateCallData: (to: string): string =>
    `DELEGATECALL vers ${to} refusé : son calldata n’est pas un appel multiSend canonique`,
  innerDelegateCall: (number: number, to: string): string =>
    `MultiSend #${number} est un DELEGATECALL vers ${to} ; refusé, car son code s’exécuterait en tant que Safe`,
  malformedMultiSend: 'Contenu MultiSend mal formé',
  tooManyTransactions: `Le contenu MultiSend comporte plus de ${MAX_MULTISEND_TRANSACTIONS} transactions`,
  jsonTooLarge: `Le JSON de la transaction dépasse ${MAX_TRANSACTION_JSON_BYTES} octets`,
  invalidJson: 'La transaction n’est pas un JSON valide',
  duplicateKey: (key: string): string => `Clé en double dans le JSON de la transaction : ${key}`,
  hashMismatch: (given: string, computed: string): string =>
    `Le safeTxHash de la transaction (${given}) ne correspond pas au hash calculé à partir de ses champs (${computed}) ; ` +
    'signature refusée',
};
