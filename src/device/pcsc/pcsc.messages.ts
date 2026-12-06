import { localize } from '#src/shared/i18n/localize.ts';
import type { PcscPlatform } from '#src/device/pcsc/pcsc.types.ts';

/** The English text of the PC/SC transport: the reference every other locale follows. */
const EN = {
  /** An operating system or CPU without a supported PC/SC ABI. */
  unsupportedPlatform: (platform: string, arch: string): string =>
    `Smart cards are not supported on ${platform} ${arch}: only on Linux, macOS and Windows, on x64 or arm64`,
  /** The system PC/SC library could not be loaded; what to install depends on the platform. */
  libraryMissing: (platform: PcscPlatform): string =>
    platform === 'linux'
      ? 'PC/SC library not found: install pcscd (sudo apt install pcscd)'
      : `PC/SC library not found: the ${platform === 'darwin' ? 'PCSC framework' : 'winscard.dll'} of the system is missing`,
  /** The PC/SC service is not running. */
  noService:
    'The smart card service is not running: on Linux run sudo systemctl enable --now pcscd.socket; on Windows ' +
    'start the Smart Card service',
  /** The PC/SC service refused this user. */
  securityViolation: 'Access to the smart card service was denied (on Linux, check the polkit rules of pcscd)',
  /** A card request on a reader without a connection (the text the addon used). */
  notConnected: 'Card Reader not connected',
  /** The PC/SC worker sent a message that fails its schema. */
  malformedMessage: 'The smart card worker sent a malformed message',
  /** The PC/SC worker answered a request with a reply of another kind. */
  unexpectedReply: 'The smart card worker answered with an unexpected reply',
  /** A PC/SC call failed: the call, then the name or hex value of the status code. */
  failed: (operation: string, code: string): string => `${operation} failed: ${code}`,
};

/** The text of the PC/SC transport, in the locale of the environment. */
export const PCSC_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
