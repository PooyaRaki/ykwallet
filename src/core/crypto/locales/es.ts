import { SCALAR_BYTES } from '#src/core/crypto/crypto.constants.ts';

/** The Spanish text of the crypto helpers. */
export const ES = {
  invalidMnemonic: 'La frase mnemotécnica no es una frase BIP-39 válida en inglés.',
  passphraseNotAscii:
    'La frase de contraseña debe contener solo caracteres ASCII imprimibles (letras sin tilde ni ñ, dígitos, símbolos ' +
    'y espacios) para que todas las billeteras deriven la misma clave',
  invalidDerivedKey: 'La clave derivada no es una clave secp256k1 válida; vuelva a ejecutar setup',
  hashFormat: `debe ser una cadena hexadecimal de ${SCALAR_BYTES} bytes con el prefijo 0x`,
  scalarRange: 'r y s deben estar en [1, n-1]',
  notOnCurve: 'La clave pública no es un punto de secp256k1',
  signatureLength: (length: number): string => `Longitud de firma inesperada: ${length}`,
  wrongSigner: 'La dirección recuperada de la firma no es la de la YubiKey',
};
