import { createSequentialPoller } from './sequential-poller.js';

let activeSession = null;

/**
 * @param {{
 *   request: () => Promise<void>,
 *   onError: (error: unknown) => void,
 *   cleanup?: () => Promise<void>,
 *   intervalMs?: number,
 * }} options
 */
export async function startTiltPolling({
  request,
  onError,
  cleanup = async () => {},
  intervalMs = 1000,
}) {
  await stopTiltPolling();

  const reportError = (error) => {
    try {
      onError(error);
    } catch {
      // Keep polling and cleanup failures handled even if the UI reporter fails.
    }
  };

  const poller = createSequentialPoller({
    task: request,
    intervalMs,
    onError: (error) => {
      reportError(error);
      void stopTiltPolling().catch(reportError);
    },
  });
  activeSession = { poller, cleanup, stopPromise: null };
  poller.start();
}

export function stopTiltPolling() {
  const session = activeSession;
  if (!session) return Promise.resolve();
  if (session.stopPromise) return session.stopPromise;

  session.poller.stop();
  session.stopPromise = Promise.resolve()
    .then(session.cleanup)
    .finally(() => {
      if (activeSession === session) activeSession = null;
    });
  return session.stopPromise;
}

export function isTiltPolling() {
  return activeSession?.poller.isRunning() ?? false;
}
