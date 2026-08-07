/**
 * Converts a promise-returning operation into a safe DOM event callback.
 * Synchronous exceptions and rejected promises are sent to the same handler.
 *
 * @param {Function} action
 * @param {(error: unknown) => void | Promise<void>} onError
 */
export function createAsyncEventHandler(action, onError) {
  return function asyncEventHandler(...args) {
    const context = this;
    void (async () => {
      try {
        await action.apply(context, args);
      } catch (error) {
        try {
          await onError(error);
        } catch (reporterError) {
          console.error(
            'Async event error reporter failed:',
            reporterError,
            'Original event error:',
            error,
          );
        }
      }
    })();
  };
}
