/**
 * Start a USB CLI session as a transaction. The initial device write must
 * succeed before UI/state changes are committed, and every failure triggers
 * rollback.
 *
 * @param {{
 *   initialWrite: () => Promise<void>,
 *   commit: () => void | Promise<void>,
 *   rollback: () => void | Promise<void>,
 *   onRollbackError?: (error: unknown) => void,
 * }} options
 */
export async function startUsbCliTransaction({
  initialWrite,
  commit,
  rollback,
  onRollbackError = () => {},
}) {
  try {
    await initialWrite();
    await commit();
  } catch (error) {
    try {
      await rollback();
    } catch (rollbackError) {
      try {
        onRollbackError(rollbackError);
      } catch {
        // Preserve the startup error even if rollback reporting also fails.
      }
    }
    throw error;
  }
}

/**
 * Observe a stream-pipe promise immediately and convert its rejection into a
 * completion signal. Serial stream failures are recovered through the reader
 * and disconnect lifecycle; leaving the pipe promise unobserved would produce
 * a separate browser-level unhandled rejection.
 *
 * @param {Promise<unknown>} completion
 * @returns {Promise<void>}
 */
export function settleSerialStreamCompletion(completion) {
  return completion.then(
    () => undefined,
    () => undefined,
  );
}
