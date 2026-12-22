import { SCALAR_BYTES } from '#src/core/crypto/crypto.constants.ts';

/** The French text of the crypto helpers. */
export const FR = {
  invalidMnemonic: 'La phrase mnémonique n’est pas une phrase BIP-39 anglaise valide.',
  passphraseNotAscii:
    'La phrase de passe doit contenir uniquement des caractères ASCII imprimables (lettres sans accent, chiffres, ' +
    'symboles et espaces) pour que tous les portefeuilles dérivent la même clé',
  invalidDerivedKey: 'La clé dérivée n’est pas une clé secp256k1 valide ; exécutez à nouveau setup',
  hashFormat: `doit être une chaîne hexadécimale de ${SCALAR_BYTES} octets avec le préfixe 0x`,
  scalarRange: 'r et s doivent être dans [1, n-1]',
  notOnCurve: 'La clé publique n’est pas un point de secp256k1',
  signatureLength: (length: number): string => `Longueur de signature inattendue : ${length}`,
  wrongSigner: 'L’adresse retrouvée à partir de la signature n’est pas celle de la YubiKey',
};
