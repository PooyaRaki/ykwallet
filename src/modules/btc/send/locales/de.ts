/** The German text of `ykwallet btc send`. */
export const DE = {
  usage: 'Aufruf: ykwallet btc send <Adresse> <Betrag|max> [--fee-rate <sat/vB>]',
  help:
    'Aufruf: ykwallet btc send <Adresse> <Betrag|max> [--fee-rate <sat/vB>]\n' +
    '\n' +
    'Sendet Bitcoin von der Adresse des YubiKeys. Der Betrag ist in BTC mit Dezimalpunkt anzugeben (etwa 0.015), oder\n' +
    'max für alles Bestätigte abzüglich der Gebühr. Nur bestätigte Outputs werden ausgegeben, das Wechselgeld geht an\n' +
    'dieselbe Adresse zurück, und die Transaktion signalisiert Replace-by-Fee. Die Zahlung wird angezeigt, bevor etwas\n' +
    'signiert wird, und nur bei y gesendet. Die Benutzer-PIN wird zuerst abgefragt und nach\n' +
    'diesem y noch einmal; dann folgt eine Berührung pro Input.\n' +
    '\n' +
    'Optionen:\n' +
    '  --fee-rate <sat/vB>   Gebührenrate, mindestens 1 (Standard: die 3-Block-Schätzung des Servers)\n' +
    '  -h, --help            Diese Hilfe anzeigen',
  twoArguments: (usage: string): string => `ykwallet btc send erwartet eine Adresse und einen Betrag. ${usage}`,
  feeRateFormat: '--fee-rate muss eine Zahl in sat/vB mit Dezimalpunkt sein, mindestens 1, etwa 4 oder 2.5',
  confirmTitle: 'Zahlung',
  toLine: (address: string): string => `An           ${address}`,
  amountLine: (amount: string): string => `Betrag       ${amount} BTC`,
  feeLine: (sats: string, rate: string): string => `Gebühr       ${sats} sat (${rate} sat/vB)`,
  changeLine: (amount: string): string => `Wechselgeld  ${amount} BTC zurück an die Adresse dieses YubiKeys`,
  noChangeLine: 'Wechselgeld  keines',
  inputsLine: (count: number): string => `Inputs       ${count} (je eine Berührung)`,
  confirmQuestion: 'Diese Zahlung signieren und senden?',
  aborted: 'Es wurde nichts signiert oder gesendet',
  estimateTooHigh: (estimate: string, maximum: string): string =>
    `Der Server schätzt eine Gebührenrate von ${estimate} sat/vB, mehr als die ${maximum} sat/vB, die ykwallet von sich ` +
    'aus akzeptiert. Prüfen Sie die aktuelle Rate bei einer vertrauenswürdigen Quelle und geben Sie sie mit --fee-rate an',
  signetWarning:
    'Dieser Schlüssel kontrolliert auch Ihre Mainnet-Adresse, und ein unehrlicher Signet-Server könnte eine Signatur ' +
    'erhalten, die die Bitcoin dort ausgibt. Verwenden Sie für Signet eine Karte mit eigener Seed-Phrase',
  checkingOutputs: (count: number): string => `Zu verwendende Outputs werden geprüft (${count})…`,
  sending: (txid: string): string =>
    `Die Zahlung wird gesendet. Wird dies unterbrochen, suchen Sie ${txid} in einem Block-Explorer, bevor Sie sie erneut senden`,
  maybeSent: (txid: string): string =>
    'Die Zahlung ist signiert und hat den Server möglicherweise erreicht; sie kann also noch ausgeführt werden. Suchen Sie ' +
    `${txid} in einem Block-Explorer. Ist sie dort, senden Sie sie nicht erneut. Fehlt sie nach einer Stunde noch, senden ` +
    'Sie sie auch dann nicht einfach erneut: Beide Zahlungen könnten ausgeführt werden. Senden Sie zuerst alle Ihre ' +
    'Bitcoin an Ihre eigene Adresse (ykwallet btc send <Ihre Adresse> max) und warten Sie, bis das bestätigt ist. Zahlen ' +
    'Sie dann erneut, aber nur, wenn die erste Zahlung immer noch fehlt',
  broadcastRefused: (reason: string, txid: string): string =>
    `Der Server hat die Zahlung abgelehnt: ${reason}. Er hat sie möglicherweise trotzdem behalten; suchen Sie ${txid} in ` +
    'einem Block-Explorer, bevor Sie sie erneut senden',
  options: {
    'fee-rate': 'Gebührenrate in sat/vB, mindestens 1 (Standard: die 3-Block-Schätzung des Servers)',
  },
  summary: 'Bitcoin von einem YubiKey senden',
};
