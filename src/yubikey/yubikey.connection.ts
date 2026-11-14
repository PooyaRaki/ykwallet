import pcsclite from '@pokusew/pcsclite';
import type { Transmit } from '../types/apdu.types.ts';
import type { YubiKeyConnection } from '../types/yubikey.types.ts';
import {
  NOT_FOUND_MESSAGE,
  CONNECT_TIMEOUT_MS,
  MAX_RESPONSE_LENGTH,
  READER_NAME_PATTERN,
} from './yubikey.constants.ts';

type PcscContext = pcsclite.PCSCLite;
type CardReader = pcsclite.CardReader;
type ReaderStatus = pcsclite.ReaderStatus;

/**
 * Checks whether a PC/SC reader belongs to a YubiKey.
 *
 * @param reader - Reader to check.
 * @returns True if the reader name looks like a YubiKey.
 */
function isYubiKeyReader(reader: CardReader): boolean {
  return READER_NAME_PATTERN.test(reader.name);
}

/**
 * Checks whether a reader status reports a card in the reader.
 *
 * @param reader - Reader that emitted the status (holds the state flag constants).
 * @param status - Status to check.
 * @returns True if a card is present.
 */
function isCardPresent(reader: CardReader, status: ReaderStatus): boolean {
  return (status.state & reader.SCARD_STATE_PRESENT) !== 0;
}

/**
 * Waits for a YubiKey reader that has a card present.
 *
 * @param pcsc - PC/SC context.
 * @param timeoutMs - How long to wait before rejecting.
 * @returns The first YubiKey reader reporting a present card.
 * @throws On PC/SC errors or when the timeout expires.
 */
function waitForYubiKeyReader(pcsc: PcscContext, timeoutMs: number): Promise<CardReader> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(NOT_FOUND_MESSAGE)), timeoutMs);
    function fail(error: Error): void {
      clearTimeout(timer);
      reject(error);
    }

    pcsc.on('error', fail);
    pcsc.on('reader', (reader) => {
      if (!isYubiKeyReader(reader)) {
        return;
      }
      reader.on('error', fail);
      reader.on('status', (status) => {
        if (isCardPresent(reader, status)) {
          clearTimeout(timer);
          resolve(reader);
        }
      });
    });
  });
}

/**
 * Connects to the card in a reader using shared access.
 *
 * @param reader - Reader holding the card.
 * @returns The negotiated transmission protocol.
 */
function connectToCard(reader: CardReader): Promise<number> {
  return new Promise((resolve, reject) => {
    // biome-ignore lint/style/useNamingConvention: option name is defined by @pokusew/pcsclite.
    reader.connect({ share_mode: reader.SCARD_SHARE_SHARED }, (error, protocol) => {
      if (error) {
        reject(error);
      } else {
        resolve(protocol);
      }
    });
  });
}

/**
 * Creates a promise-based transmit function for a connected card.
 *
 * @param reader - Connected reader.
 * @param protocol - Protocol negotiated on connect.
 * @returns A function that sends an APDU and resolves with the raw response.
 */
function createTransmit(reader: CardReader, protocol: number): Transmit {
  return (apdu) =>
    new Promise((resolve, reject) => {
      reader.transmit(apdu, MAX_RESPONSE_LENGTH, protocol, (error, response) => {
        if (error) {
          reject(error);
        } else {
          resolve(response);
        }
      });
    });
}

/**
 * Creates a function that disconnects from the card and then releases the PC/SC context.
 *
 * @param pcsc - PC/SC context.
 * @param reader - Connected reader.
 * @returns The close function.
 */
function createClose(pcsc: PcscContext, reader: CardReader): () => void {
  return () => {
    reader.disconnect(reader.SCARD_LEAVE_CARD, () => {
      pcsc.close();
    });
  };
}

/**
 * Waits (up to {@link CONNECT_TIMEOUT_MS}) for a YubiKey with a card present and connects to it.
 *
 * @returns An open connection; call `close()` when done.
 * @throws If no YubiKey appears in time or the connection fails.
 */
export async function connectYubiKey(): Promise<YubiKeyConnection> {
  const pcsc = pcsclite();
  try {
    const reader = await waitForYubiKeyReader(pcsc, CONNECT_TIMEOUT_MS);
    const protocol = await connectToCard(reader);
    return { transmit: createTransmit(reader, protocol), close: createClose(pcsc, reader) };
  } catch (error) {
    pcsc.close();
    throw error;
  }
}
