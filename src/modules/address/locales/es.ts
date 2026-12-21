/** The Spanish text of `ykwallet address`. */
export const ES = {
  usage: 'Uso: ykwallet address',
  help:
    'Uso: ykwallet address\n' +
    '\n' +
    'Muestra la dirección de firmante de una YubiKey una vez que la tarjeta ha demostrado que contiene la clave:\n' +
    'tras el PIN de usuario, firma un desafío aleatorio (toque la YubiKey cuando se le pida), y la dirección\n' +
    'recuperada de la firma debe coincidir. No se firma nada más. Se rechaza cualquier tarjeta que incumpla la\n' +
    'política de la tarjeta, tal como la aplica ykwallet safe sign (sin excepción para firmware antiguo).\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  noArguments: (usage: string): string => `ykwallet address no admite argumentos. ${usage}`,
  proofNotice: 'Para demostrar que contiene la clave, esta YubiKey firma un desafío aleatorio (no se firma nada más)',
  proven: 'La YubiKey ha demostrado que contiene la clave de esta dirección',
  summary: 'Mostrar la dirección de firmante de una YubiKey, demostrada con el PIN de usuario',
};
