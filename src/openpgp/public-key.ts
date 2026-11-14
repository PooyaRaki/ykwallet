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
 * Returns the bytes inside the 7F49 template, bounded by the template's declared length.
 *
 * @param response - Public key response data starting with the 7F49 tag.
 * @returns The template content.
 * @throws If the declared length runs past the end of the response.
 */
function readTemplateContent(response: Buffer): Buffer {
  const { valueLength, valueOffset } = readBerLength(response, PUBLIC_KEY_TAG.TEMPLATE.length);
  const endOffset = valueOffset + valueLength;
  if (endOffset > response.length) {
    throw new Error('Truncated public key template in card response');
  }
  return response.subarray(valueOffset, endOffset);
}

/**
 * Pulls the EC point (tag 86) out of a public key response, with or without the 7F49 wrapper.
 *
 * @param response - Public key response data.
 * @returns The uncompressed EC point (`04 ‖ x ‖ y`).
 * @throws If the response contains no EC point, or the template length runs past the response.
 */
export function extractEcPoint(response: Buffer): Buffer {
  const content = hasPublicKeyTemplate(response) ? readTemplateContent(response) : response;
  const point = findTlvValue(content, PUBLIC_KEY_TAG.EC_POINT);
  if (point === undefined) {
    throw new Error('No public key in card response');
  }
  return point;
}
