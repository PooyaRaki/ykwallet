/** The answers to "how do you want to give the transaction?", in the order the choices are listed. */
export const BUILD_METHOD = { FETCH: '1', FIELDS: '2', FORM: '3' } as const;

/** The most characters a field other than `data` takes: an address, a hash or a uint256 fits. */
export const FIELD_MAX_LENGTH = 100;

/** The most characters `data` takes: the transaction JSON's own limit, 1 MiB. */
export const DATA_MAX_LENGTH: number = 1024 * 1024;
