import { withDeviceTimeout } from './device-timeout.js';

/**
 * Own the notification resources used by one BLE CLI session.
 */
export class BleCliSession {
  /**
   * @param {{
   *   configurationCharacteristic: any,
   *   serialCharacteristic: any,
   *   onSerialData: (event: Event) => void,
   *   onCleanupError?: (message: string) => void,
   * }} options
   */
  constructor({
    configurationCharacteristic,
    serialCharacteristic,
    onSerialData,
    onCleanupError = () => {},
  }) {
    this.configurationCharacteristic = configurationCharacteristic;
    this.serialCharacteristic = serialCharacteristic;
    this.onSerialData = onSerialData;
    this.onCleanupError = onCleanupError;
    this.configurationReader = null;
    this.configurationStream = null;
    this.configurationStartAttempted = false;
    this.serialStartAttempted = false;
    this.serialListenerAttached = false;
    this.closed = false;
    this.closePromise = null;
  }

  async startConfigurationNotifications() {
    if (this.closed) throw new Error('Bluetooth CLI session is closed');
    if (this.configurationReader) return;
    this.configurationStartAttempted = true;
    try {
      this.configurationStream = createCharacteristicValueStream(this.configurationCharacteristic);
      this.configurationReader = this.configurationStream.getReader();
      await this.configurationCharacteristic.startNotifications();
    } catch (error) {
      await this.stopConfigurationNotifications();
      throw error;
    }
  }

  /** @param {string} [operation] */
  async readConfigurationNotification(operation = 'Bluetooth CLI configuration notification') {
    if (!this.configurationReader) {
      throw new Error('Bluetooth CLI configuration notifications have not been started');
    }
    const result = await withDeviceTimeout(this.configurationReader.read(), operation);
    if (result.done) throw new Error('Bluetooth CLI configuration notification stream closed');
    return result;
  }

  async stopConfigurationNotifications() {
    const reader = this.configurationReader;
    this.configurationReader = null;
    this.configurationStream = null;

    if (reader) await cancelAndReleaseReader(reader, 'configuration notification reader', this);
    if (this.configurationStartAttempted) {
      this.configurationStartAttempted = false;
      await stopNotifications(
        this.configurationCharacteristic,
        'configuration notifications',
        this,
      );
    }
  }

  async startSerialNotifications() {
    if (this.closed) throw new Error('Bluetooth CLI session is closed');
    if (this.serialListenerAttached) return;
    this.serialStartAttempted = true;
    try {
      await this.serialCharacteristic.startNotifications();
      this.serialCharacteristic.addEventListener('characteristicvaluechanged', this.onSerialData);
      this.serialListenerAttached = true;
    } catch (error) {
      await this.stopSerialNotifications();
      throw error;
    }
  }

  async stopSerialNotifications() {
    if (this.serialListenerAttached) {
      this.serialCharacteristic.removeEventListener(
        'characteristicvaluechanged',
        this.onSerialData,
      );
      this.serialListenerAttached = false;
    }
    if (this.serialStartAttempted) {
      this.serialStartAttempted = false;
      await stopNotifications(this.serialCharacteristic, 'serial notifications', this);
    }
  }

  close() {
    if (this.closePromise) return this.closePromise;
    this.closed = true;
    this.closePromise = (async () => {
      await this.stopSerialNotifications();
      await this.stopConfigurationNotifications();
    })();
    return this.closePromise;
  }

  closeLocalResources() {
    if (this.closePromise) return this.closePromise;
    this.closed = true;
    this.closePromise = (async () => {
      if (this.serialListenerAttached) {
        try {
          this.serialCharacteristic.removeEventListener(
            'characteristicvaluechanged',
            this.onSerialData,
          );
        } catch (error) {
          this.reportCleanupError(`could not remove the serial notification listener: ${error}`);
        } finally {
          this.serialListenerAttached = false;
        }
      }
      this.serialStartAttempted = false;

      const reader = this.configurationReader;
      this.configurationReader = null;
      this.configurationStream = null;
      this.configurationStartAttempted = false;
      if (reader) {
        await cancelAndReleaseReader(reader, 'configuration notification reader', this);
      }
    })();
    return this.closePromise;
  }

  /** @param {string} message */
  reportCleanupError(message) {
    try {
      this.onCleanupError(message);
    } catch {
      // Cleanup remains best-effort even if its UI reporter fails.
    }
  }
}

function createCharacteristicValueStream(characteristic) {
  let listener;
  return new ReadableStream({
    start(controller) {
      listener = (event) => controller.enqueue(event.target.value);
      characteristic.addEventListener('characteristicvaluechanged', listener);
    },
    cancel() {
      characteristic.removeEventListener('characteristicvaluechanged', listener);
    },
  });
}

async function cancelAndReleaseReader(reader, description, session) {
  try {
    await reader.cancel();
  } catch (error) {
    session.reportCleanupError(`could not cancel the ${description}: ${error}`);
  }
  try {
    reader.releaseLock();
  } catch (error) {
    session.reportCleanupError(`could not release the ${description}: ${error}`);
  }
}

async function stopNotifications(characteristic, description, session) {
  try {
    await characteristic.stopNotifications();
  } catch (error) {
    session.reportCleanupError(`could not stop ${description}: ${error}`);
  }
}
