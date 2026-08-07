import { DEVICE_RESPONSE_TIMEOUT_MS, withDeviceTimeout } from './device-timeout.js';

/**
 * @param {{
 *   read: () => Promise<{value?: string, done?: boolean}>,
 *   wake: () => Promise<void>,
 *   cancel: () => Promise<void>,
 *   onData?: (value: string) => void,
 *   onError?: (error: unknown) => void,
 *   onClose?: () => void,
 *   onTerminated?: (details: {expected: boolean, error?: unknown}) => void,
 *   isStopBoundary?: (buffer: string) => boolean,
 *   stopTimeoutMs?: number,
 *   stopOperation?: string,
 * }} options
 */
export function createSerialReadLoopController({
  read,
  wake,
  cancel,
  onData = () => {},
  onError = () => {},
  onClose = () => {},
  onTerminated = () => {},
  isStopBoundary = () => true,
  stopTimeoutMs = DEVICE_RESPONSE_TIMEOUT_MS,
  stopOperation = 'serial input boundary while stopping',
}) {
  let keepReading = false;
  let drainUntilBoundary = false;
  let stopBoundaryArmed = false;
  let stopBuffer = '';
  let activeLoop = null;
  let activeStop = null;
  let stopRequested = false;

  async function run() {
    let terminationError;
    try {
      while (keepReading || drainUntilBoundary) {
        try {
          const { value, done } = await read();
          if (done) break;
          if (value !== undefined) {
            onData(value);
            if (drainUntilBoundary && stopBoundaryArmed) {
              stopBuffer += value;
              if (isStopBoundary(stopBuffer)) drainUntilBoundary = false;
            }
          }
        } catch (error) {
          terminationError = error;
          if (!stopRequested) {
            try {
              onError(error);
            } catch {
              // Error reporting must not prevent termination recovery.
            }
          }
          break;
        }
      }
    } finally {
      const expected = stopRequested;
      keepReading = false;
      drainUntilBoundary = false;
      stopBoundaryArmed = false;
      stopBuffer = '';
      try {
        onClose();
      } catch {
        // UI logging must not prevent termination recovery.
      }
      try {
        onTerminated({ expected, error: terminationError });
      } catch {
        // The owner is responsible for observing any asynchronous recovery.
      }
    }
  }

  return {
    start() {
      if (activeLoop) return activeLoop;
      stopRequested = false;
      keepReading = true;
      const loop = run();
      activeLoop = loop;
      const clearLoop = () => {
        if (activeLoop === loop) activeLoop = null;
      };
      void loop.then(clearLoop, clearLoop);
      return loop;
    },

    /** @param {{cancelPendingRead?: boolean}} [options] */
    stop({ cancelPendingRead = false } = {}) {
      if (activeStop) return activeStop;
      if (!activeLoop) return Promise.resolve();

      const loop = activeLoop;
      stopRequested = true;
      drainUntilBoundary = !cancelPendingRead;
      stopBoundaryArmed = false;
      stopBuffer = '';
      keepReading = false;
      activeStop = (async () => {
        if (cancelPendingRead) {
          drainUntilBoundary = false;
          await cancel();
          await loop;
        } else {
          try {
            await wake();
            stopBuffer = '';
            stopBoundaryArmed = true;
            await withDeviceTimeout(loop, stopOperation, stopTimeoutMs);
          } catch (error) {
            drainUntilBoundary = false;
            await cancel();
            await loop;
            throw error;
          }
        }
      })().finally(() => {
        activeStop = null;
      });
      return activeStop;
    },

    isRunning() {
      return activeLoop !== null;
    },
  };
}
