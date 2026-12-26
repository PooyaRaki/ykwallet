/** The Spanish text of `ykwallet address`. */
export const ES = {
  usage: 'Uso: ykwallet address',
  help:
    'Uso: ykwallet address\n' +
    '\n' +
    'Muestra la dirección de Ethereum de una YubiKey (la dirección de firmante) y después su dirección de Bitcoin\n' +
    '(SegWit nativo, en la red definida en bitcoin.network), una por línea, una vez que la tarjeta ha demostrado que\n' +
    'contiene ambas claves: tras el PIN de usuario, cada clave firma un desafío aleatorio (toque la YubiKey cuando se le\n' +
    'pida, una vez por clave). No se firma nada más ni se contacta con ningún servidor, así que funciona sin conexión.\n' +
    '\n' +
    'Una YubiKey sin una clave de Bitcoin utilizable muestra solo su dirección de Ethereum, y un aviso indica el motivo.\n' +
    'Se rechaza cualquier tarjeta que incumpla la política de la tarjeta, tal como la aplica ykwallet safe sign (sin\n' +
    'excepción para firmware antiguo).\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  noArguments: (usage: string): string => `ykwallet address no admite argumentos. ${usage}`,
  networkNotice: (network: string): string => `Red de Bitcoin: ${network}`,
  ethereumProofNotice:
    'Para demostrar que contiene la clave de Ethereum, esta YubiKey firma un desafío aleatorio (no se firma nada más)',
  ethereumProven: 'La YubiKey ha demostrado que contiene la clave de su dirección de Ethereum',
  bitcoinProofNotice:
    'Para demostrar que contiene la clave de Bitcoin, esta YubiKey firma un desafío aleatorio (no se firma nada más)',
  bitcoinProven: 'La YubiKey ha demostrado que contiene la clave de su dirección de Bitcoin',
  noBitcoinAddress: (reason: string): string => `Sin dirección de Bitcoin: ${reason}`,
  summary: 'Mostrar las direcciones de Ethereum y Bitcoin de una YubiKey, demostradas con el PIN de usuario',
};
