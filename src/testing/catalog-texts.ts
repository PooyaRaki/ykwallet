import { faker } from '@faker-js/faker';

/**
 * Collects every text of a messages catalog, nested groups included. A message with values is called with one random
 * word per parameter, so its fixed text shows up too.
 *
 * @param {unknown} catalog - A `<MODULE>_MESSAGES` object, or one value inside it.
 *
 * @returns {string[]} Each text, in the catalog's order.
 */
export function catalogTexts(catalog: unknown): string[] {
  const value: unknown =
    typeof catalog === 'function'
      ? catalog(...faker.helpers.multiple(() => faker.lorem.word(), { count: catalog.length }))
      : catalog;
  if (typeof value === 'string') {
    return [value];
  }
  if (typeof value === 'object' && value !== null) {
    return Object.values(value).flatMap(catalogTexts);
  }
  return [];
}
