/**
 * Run an asynchronous task sequentially, waiting between completed runs.
 * Stopping prevents future runs and suppresses errors from an in-flight task.
 *
 * @param {{
 *   task: () => Promise<void>,
 *   intervalMs: number,
 *   onError?: (error: unknown) => void,
 * }} options
 */
export function createSequentialPoller({ task, intervalMs, onError = () => {} }) {
  let running = false;
  let timerId;

  const run = async () => {
    if (!running) return;
    try {
      await task();
    } catch (error) {
      if (running) {
        try {
          onError(error);
        } catch {
          // Error reporting must not turn a handled polling failure into an
          // unhandled promise rejection.
        }
      }
      running = false;
      return;
    }
    if (running) timerId = setTimeout(run, intervalMs);
  };

  return {
    start() {
      if (running) return;
      running = true;
      void run();
    },
    stop() {
      running = false;
      if (timerId !== undefined) clearTimeout(timerId);
      timerId = undefined;
    },
    isRunning() {
      return running;
    },
  };
}
