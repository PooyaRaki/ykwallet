/** The Spanish text of `ykwallet address`. */
export const ES = {
  usage: 'Uso: ykwallet address',
  help:
    'Uso: ykwallet address\n' +
    '\n' +
    'Muestra la dirección de Ethereum de una YubiKey (la dirección de firmante) y después su dirección de Bitcoin\n' +
    '(SegWit nativo, en la red definida en bitcoin.network), una por línea, cada una en cuanto la tarjeta ha demostrado\n' +
    'que contiene esa clave: tras el PIN de usuario, la clave firma un desafío aleatorio (toque la YubiKey cuando se le\n' +
    'pida, una vez por clave). No se firma nada más ni se contacta con ningún servidor, así que funciona sin conexión.\n' +
    'Sin una configuración utilizable, la red es mainnet.\n' +
    '\n' +
    'Una YubiKey con una sola clave utilizable muestra solo la dirección de esa clave, y un aviso indica el motivo. Se\n' +
    'rechaza cualquier tarjeta que incumpla la política de la tarjeta, tal como la aplica ykwallet safe sign (sin\n' +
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
  noEthereumAddress: (reason: string): string => `Sin dirección de Ethereum: ${reason}`,
  defaultNetwork: (network: string, reason: string): string =>
    `No se puede usar la configuración, así que la dirección de Bitcoin es para ${network}, la red predeterminada: ${reason}`,
  noBitcoinAddress: (reason: string): string => `Sin dirección de Bitcoin: ${reason}`,
  summary: 'Mostrar las direcciones de Ethereum y Bitcoin de una YubiKey, demostradas con el PIN de usuario',
};
