export class BleOperationBusyError extends Error {
  /** @param {string} requestedOperation @param {string} activeOperation */
  constructor(requestedOperation, activeOperation) {
    super(
      `Cannot start Bluetooth operation "${requestedOperation}" because "${activeOperation}" is already in progress.`,
    );
    this.name = 'BleOperationBusyError';
    this.requestedOperation = requestedOperation;
    this.activeOperation = activeOperation;
  }
}

export function createBleOperationController() {
  /** @type {{name: string, token: symbol} | null} */
  let activeOperation = null;

  return {
    /**
     * Reserve exclusive access to the shared BLE characteristics.
     *
     * @param {string} name
     */
    acquire(name) {
      if (activeOperation) {
        throw new BleOperationBusyError(name, activeOperation.name);
      }

      const token = Symbol(name);
      activeOperation = { name, token };
      let released = false;

      return {
        release() {
          if (released) return;
          released = true;
          if (activeOperation?.token === token) activeOperation = null;
        },
      };
    },

    /**
     * @template T
     * @param {string} name
     * @param {() => T | Promise<T>} action
     * @returns {Promise<T>}
     */
    async runExclusive(name, action) {
      const reservation = this.acquire(name);
      try {
        return await action();
      } finally {
        reservation.release();
      }
    },

    getSnapshot() {
      return activeOperation ? { name: activeOperation.name } : null;
    },
  };
}

const browserBleOperationController = createBleOperationController();

/**
 * @template T
 * @param {string} name
 * @param {() => T | Promise<T>} action
 * @returns {Promise<T>}
 */
export function runExclusiveBleOperation(name, action) {
  return browserBleOperationController.runExclusive(name, action);
}

export function getActiveBleOperation() {
  return browserBleOperationController.getSnapshot();
}
