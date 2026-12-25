/** The Spanish text of `ykwallet btc balance`. */
export const ES = {
  usage: 'Uso: ykwallet btc balance',
  help:
    'Uso: ykwallet btc balance\n' +
    '\n' +
    'Muestra la dirección de Bitcoin de la YubiKey, su saldo confirmado y sin confirmar, y sus salidas no gastadas,\n' +
    'de mayor a menor, según el servidor Esplora de bitcoin.network. El PIN solo se pide para\n' +
    'desbloquear una configuración guardada. Solo en modo en línea.\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  noArguments: (usage: string): string => `ykwallet btc balance no admite argumentos. ${usage}`,
  balance: (confirmed: string, unconfirmed: string): string =>
    `Saldo  ${confirmed} BTC  (${unconfirmed} sin confirmar)`,
  output: (amount: string, outpoint: string, isUnconfirmed: boolean): string =>
    `${amount}  ${outpoint}${isUnconfirmed ? '  [sin confirmar]' : ''}`,
  noOutputs: 'No hay salidas sin gastar',
  summary: 'Mostrar el saldo de Bitcoin y las salidas no gastadas de una YubiKey (en línea)',
};
