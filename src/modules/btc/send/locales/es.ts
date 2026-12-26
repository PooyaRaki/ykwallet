/** The Spanish text of `ykwallet btc send`. */
export const ES = {
  usage: 'Uso: ykwallet btc send <dirección> <importe|max> [--fee-rate <sat/vB>]',
  help:
    'Uso: ykwallet btc send <dirección> <importe|max> [--fee-rate <sat/vB>]\n' +
    '\n' +
    'Envía bitcoins desde la dirección de la YubiKey. El importe se indica en BTC con punto decimal (como 0.015), o\n' +
    'max para enviar todo lo confirmado menos la comisión. Solo se gastan salidas confirmadas, el cambio vuelve a la\n' +
    'misma dirección y la transacción señala replace-by-fee. El pago se muestra antes de firmar nada y solo se envía\n' +
    'si responde y. El PIN de usuario se pide al principio y otra vez tras esa y; después, un toque por\n' +
    'entrada.\n' +
    '\n' +
    'Opciones:\n' +
    '  --fee-rate <sat/vB>   Tasa de comisión, mínimo 1 (por defecto: la estimación del servidor a 3 bloques)\n' +
    '  -h, --help            Mostrar esta ayuda',
  twoArguments: (usage: string): string => `ykwallet btc send necesita una dirección y un importe. ${usage}`,
  feeRateFormat: '--fee-rate debe ser un número en sat/vB con punto decimal, como mínimo 1, por ejemplo 4 o 2.5',
  confirmTitle: 'Pago',
  toLine: (address: string): string => `Para      ${address}`,
  amountLine: (amount: string): string => `Importe   ${amount} BTC`,
  feeLine: (sats: string, rate: string): string => `Comisión  ${sats} sat (${rate} sat/vB)`,
  changeLine: (amount: string): string => `Cambio    ${amount} BTC de vuelta a la dirección de esta YubiKey`,
  noChangeLine: 'Cambio    ninguno',
  inputsLine: (count: number): string => `Entradas  ${count} (un toque por cada una)`,
  confirmQuestion: '¿Firmar y enviar este pago?',
  aborted: 'No se ha firmado ni enviado nada',
  estimateTooHigh: (estimate: string, maximum: string): string =>
    `El servidor estima una tasa de comisión de ${estimate} sat/vB, superior a los ${maximum} sat/vB que ykwallet acepta ` +
    'por sí solo. Compruebe la tasa actual en una fuente de confianza e indíquela con --fee-rate',
  signetWarning:
    'Esta clave también controla su dirección de mainnet, y un servidor de signet deshonesto podría obtener una firma ' +
    'que gaste los bitcoins que hay allí. Para signet, use una tarjeta con su propia frase semilla',
  checkingOutputs: (count: number): string => `Comprobando las salidas que se van a gastar (${count})…`,
  sending: (txid: string): string =>
    `Enviando el pago. Si se interrumpe, busque ${txid} en un explorador de bloques antes de volver a enviarlo`,
  maybeSent: (txid: string): string =>
    'El pago está firmado y puede haber llegado al servidor, por lo que aún puede completarse. Busque ' +
    `${txid} en un explorador de bloques. Si aparece, no vuelva a enviarlo. Si al cabo de una hora sigue sin aparecer, ` +
    'tampoco lo envíe de nuevo sin más: podrían completarse ambos pagos. Primero envíe todos sus bitcoins a su propia ' +
    'dirección (ykwallet btc send <su dirección> max) y espere a que se confirme. Después vuelva a pagar, pero solo si el ' +
    'primer pago sigue sin aparecer',
  broadcastRefused: (reason: string, txid: string): string =>
    `El servidor ha rechazado el pago: ${reason}. Es posible que aun así lo conserve; busque ${txid} en un explorador de ` +
    'bloques antes de volver a enviarlo',
  options: {
    'fee-rate': 'Tasa de comisión en sat/vB, mínimo 1 (por defecto: la estimación del servidor a 3 bloques)',
  },
  summary: 'Enviar bitcoins desde una YubiKey',
};
