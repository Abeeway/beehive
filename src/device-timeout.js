export const DEVICE_RESPONSE_TIMEOUT_MS = 10_000;

export class DeviceTimeoutError extends Error {
  /** @param {string} operation @param {number} timeoutMs */
  constructor(operation, timeoutMs) {
    const seconds = timeoutMs / 1000;
    super(
      `Device did not respond within ${seconds} second${seconds === 1 ? '' : 's'} (${operation}).`,
    );
    this.name = 'DeviceTimeoutError';
    this.operation = operation;
    this.timeoutMs = timeoutMs;
  }
}

/**
 * Reject a device operation if it does not settle within the requested time.
 *
 * @template T
 * @param {PromiseLike<T>} operationPromise
 * @param {string} operation
 * @param {number} [timeoutMs]
 * @returns {Promise<T>}
 */
export async function withDeviceTimeout(
  operationPromise,
  operation,
  timeoutMs = DEVICE_RESPONSE_TIMEOUT_MS,
) {
  let timeoutId;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => reject(new DeviceTimeoutError(operation, timeoutMs)), timeoutMs);
  });

  try {
    return /** @type {Promise<T>} */ (await Promise.race([operationPromise, timeoutPromise]));
  } finally {
    clearTimeout(timeoutId);
  }
}

export function isDeviceTimeoutError(error) {
  return error instanceof DeviceTimeoutError || error?.name === 'DeviceTimeoutError';
}
