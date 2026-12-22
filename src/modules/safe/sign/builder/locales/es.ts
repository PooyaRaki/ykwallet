/** The Spanish text of the transaction builder of `ykwallet safe sign`. */
export const ES = {
  methodTitle: '¿Cómo quiere indicar la transacción?',
  methods: [
    'Obtenerla del Transaction Service mediante su safeTxHash (modo en línea)',
    'Introducir sus campos uno por uno',
    'Rellenar un formulario, moviéndose entre los campos con las teclas de flecha',
  ],
  methodPrompt: (count: number): string => `Elija [1-${count}]: `,
  methodLabel: 'Elección',
  noMethod: 'No se ha elegido cómo indicar la transacción',
  formTitle: 'Transacción de Safe',
  formDone: 'Revisar y firmar',
  addressHint: '0x y 40 dígitos hexadecimales',
  chainIdHint: 'decimal, p. ej. 1 para Ethereum',
  safeVersionHint: 'aparece en Safe{Wallet}, en la configuración (Settings)',
  valueHint: 'wei, en decimal',
  dataHint: 'hexadecimal con el prefijo 0x; 0x si no hay datos',
  operationHint: '0 CALL o 1 DELEGATECALL',
  decimalHint: 'decimal',
  hashHint: '0x y 64 dígitos hexadecimales, de la transacción en Safe{Wallet}',
};
