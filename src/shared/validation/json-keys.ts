import type { Frame, ScanStep } from '#src/shared/validation/validation.types.ts';

/**
 * Finds the end of the string literal starting at `start` (a `"`), skipping escaped characters.
 *
 * @param {string} text - Valid JSON text.
 * @param {number} start - Index of the opening quote.
 *
 * @returns {number} The index just past the closing quote.
 */
function endOfString(text: string, start: number): number {
  let index = start + 1;
  while (index < text.length && text[index] !== '"') {
    index += text[index] === '\\' ? 2 : 1;
  }
  return index + 1;
}

/**
 * Tracks the containers opened and closed by one structural character; any other character is ignored.
 *
 * @param {Frame[]} frames - The open containers, innermost last; updated in place.
 * @param {string | undefined} character - The character outside any string literal.
 */
function trackStructure(frames: Frame[], character: string | undefined): void {
  switch (character) {
    case '{':
      frames.push({ keys: new Set(), expectKey: true });
      break;
    case '[':
      frames.push(undefined);
      break;
    case '}':
    case ']':
      frames.pop();
      break;
    case ',': {
      const frame = frames.at(-1);
      if (frame !== undefined) {
        frame.expectKey = true;
      }
      break;
    }
    default:
      break;
  }
}

/**
 * Records a string literal as a key of the innermost object when a key is expected there (values are ignored).
 *
 * @param {Frame} frame - The innermost container (`undefined` for an array); updated in place.
 * @param {string} literal - The string literal, quotes included.
 *
 * @returns {string | undefined} The decoded key if that object already has it, otherwise undefined.
 */
function recordKey(frame: Frame, literal: string): string | undefined {
  if (frame?.expectKey !== true) {
    return undefined;
  }
  const key = String(JSON.parse(literal));
  if (frame.keys.has(key)) {
    return key;
  }
  frame.keys.add(key);
  frame.expectKey = false;
  return undefined;
}

/**
 * Scans the JSON text at one index: a whole string literal, recorded as a key where one is expected, or one other
 * character, tracked when it opens or closes a container.
 *
 * @param {string} text - Valid JSON text.
 * @param {number} index - Where to scan, outside any string literal.
 * @param {Frame[]} frames - The open containers, innermost last; updated in place.
 *
 * @returns {ScanStep} Where to scan next, and the key if it is a duplicate.
 */
function scanAt(text: string, index: number, frames: Frame[]): ScanStep {
  if (text[index] !== '"') {
    trackStructure(frames, text[index]);
    return { next: index + 1, duplicate: undefined };
  }
  const end = endOfString(text, index);
  return { next: end, duplicate: recordKey(frames.at(-1), text.slice(index, end)) };
}

/**
 * Finds the first key that occurs twice in the same JSON object, at any depth. `JSON.parse` silently keeps the last
 * occurrence, so a file could show one value to a reviewer's tool and another to this one. Keys are compared after
 * decoding their escapes (`"to"` is `"to"`).
 *
 * @param {string} text - Text that `JSON.parse` has already accepted (the scan relies on it being valid JSON).
 *
 * @returns {string | undefined} The decoded duplicate key, or undefined if every object has distinct keys.
 */
export function findDuplicateKey(text: string): string | undefined {
  const frames: Frame[] = [];
  let index = 0;
  while (index < text.length) {
    const step = scanAt(text, index, frames);
    if (step.duplicate !== undefined) {
      return step.duplicate;
    }
    index = step.next;
  }
  return undefined;
}
