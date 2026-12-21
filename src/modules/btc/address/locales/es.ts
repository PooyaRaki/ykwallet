/** The Spanish text of `ykwallet btc address`. */
export const ES = {
  usage: 'Uso: ykwallet btc address',
  help:
    'Uso: ykwallet btc address\n' +
    '\n' +
    'Muestra la dirección de Bitcoin de una YubiKey (SegWit nativo, en la red definida en bitcoin.network) una vez\n' +
    'que la tarjeta ha demostrado que contiene la clave: tras el PIN de usuario, firma un desafío aleatorio (toque la\n' +
    'YubiKey cuando se le pida). No se firma nada más ni se contacta con ningún servidor, así que funciona sin\n' +
    'conexión.\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  noArguments: (usage: string): string => `ykwallet btc address no admite argumentos. ${usage}`,
  proofNotice:
    'Para demostrar que contiene la clave de Bitcoin, esta YubiKey firma un desafío aleatorio (no se firma nada más)',
  proven: 'La YubiKey ha demostrado que contiene la clave de esta dirección de Bitcoin',
  summary: 'Mostrar la dirección de Bitcoin de una YubiKey, demostrada con el PIN de usuario',
};
