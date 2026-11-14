import type { Hex } from 'viem';
import type { SigningObserver } from '../types/safe.types.ts';

/** Usage line printed when the arguments are invalid. */
const USAGE = 'Usage: bun sign 0x<64-hex-char safeTxHash>';

/** Prints signing progress to the terminal. */
export const consoleSigningObserver: SigningObserver = {
  onSignerResolved: (signer, hash) => {
    console.log(`Signer:     ${signer}`);
    console.log(`safeTxHash: ${hash}`);
  },
  onAwaitingTouch: () => {
    console.log('👆 Touch your YubiKey…');
  },
};

/** Prints the command-line usage to stderr. */
export function printUsage(): void {
  console.error(USAGE);
}

/**
 * Prints the final signature.
 *
 * @param signature - 65-byte Ethereum signature.
 */
export function printSignature(signature: Hex): void {
  console.log(`\nSignature:  ${signature}`);
}
