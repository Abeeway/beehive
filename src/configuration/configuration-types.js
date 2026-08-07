/** @typedef {number | string | number[]} ParameterValue */

/**
 * @typedef {object} ConfigurationEntry
 * @property {{name: string, id: number, type?: 'i32' | 'string' | 'array'}} parameter
 * @property {ParameterValue} value
 * @property {string} [sourceLine]
 */

/**
 * Capability implemented by Bluetooth and Serial configuration services.
 *
 * @typedef {object} ConfigurationService
 * @property {() => Promise<void>} open
 * @property {() => Promise<void>} close
 * @property {(entry: ConfigurationEntry) => Promise<{accepted: boolean, message?: string}>} writeParameter
 * @property {(parameters: Array<ConfigurationEntry['parameter']>) => Promise<{entries: ConfigurationEntry[], errors: string[], expectedCount?: number}>} readParameters
 * @property {() => Promise<{accepted: boolean, message?: string}>} save
 */

/**
 * @typedef {object} ConfigurationExportResult
 * @property {string} contents
 * @property {number} exportedCount
 * @property {number} expectedCount
 * @property {number} omittedCount
 * @property {string[]} issues
 * @property {boolean} complete
 */

export {};
