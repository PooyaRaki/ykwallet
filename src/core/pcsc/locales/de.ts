import type { PcscPlatform } from '#src/core/pcsc/pcsc.types.ts';
import type { Messages } from '#src/core/pcsc/locales/messages.types.ts';

/** The German text of the PC/SC transport. */
export const DE: Messages = {
  unsupportedPlatform: (platform: string, arch: string): string =>
    `Smartcards werden auf ${platform} ${arch} nicht unterstützt: nur auf Linux, macOS und Windows, auf x64 oder arm64`,
  libraryMissing: (platform: PcscPlatform): string =>
    platform === 'linux'
      ? 'PC/SC-Bibliothek nicht gefunden: Installieren Sie pcscd (sudo apt install pcscd)'
      : `PC/SC-Bibliothek nicht gefunden: ${platform === 'darwin' ? 'Das PCSC-Framework' : 'Die winscard.dll'} des Systems fehlt`,
  noService:
    'Der Smartcard-Dienst läuft nicht: Führen Sie unter Linux sudo systemctl enable --now pcscd.socket aus; starten ' +
    'Sie unter Windows den Dienst „Smartcard“',
  securityViolation:
    'Der Zugriff auf den Smartcard-Dienst wurde verweigert (prüfen Sie unter Linux die polkit-Regeln von pcscd)',
  notConnected: 'Kartenleser nicht verbunden',
  malformedMessage: 'Der Smartcard-Worker hat eine fehlerhafte Nachricht gesendet',
  unexpectedReply: 'Der Smartcard-Worker hat unerwartet geantwortet',
  failed: (operation: string, code: string): string => `${operation} fehlgeschlagen: ${code}`,
};
