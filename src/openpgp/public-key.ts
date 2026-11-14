import { PUBLIC_KEY_TAG } from './openpgp.constants.ts';
import { findTlvValue, readBerLength } from '../apdu/ber-tlv.ts';

/**
 * Checks whether a response starts with the 7F49 public key template tag.
 *
 * @param response - Public key response data.
 * @returns True if the template wrapper is present.
 */
function hasPublicKeyTemplate(response: Buffer): boolean {
  const [firstTagByte, secondTagByte] = PUBLIC_KEY_TAG.TEMPLATE;
  return response.at(0) === firstTagByte && response.at(1) === secondTagByte;
}

/**
 * Pulls the EC point (tag 86) out of a public key response, with or without the 7F49 wrapper.
 *
 * @param response - Public key response data.
 * @returns The uncompressed EC point (`04 ‖ x ‖ y`).
 * @throws If the response contains no EC point.
 */
export function extractEcPoint(response: Buffer): Buffer {
  const contentOffset = hasPublicKeyTemplate(response)
    ? readBerLength(response, PUBLIC_KEY_TAG.TEMPLATE.length).valueOffset
    : 0;
  const point = findTlvValue(response, PUBLIC_KEY_TAG.EC_POINT, contentOffset);
  if (point === undefined) {
    throw new Error('No public key in card response');
  }
  return point;
}
