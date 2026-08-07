import * as abw from './abw.js';
import { BleCliSession } from './ble-cli-session.js';

/**
 * Owns notification resources and device-side CLI activation for one BLE CLI
 * operation.
 */
export class BleDeviceCliSession {
  /**
   * @param {{
   *   configurationCharacteristic: any,
   *   serialCharacteristic: any,
   *   simpleCommandCharacteristic: any,
   *   isAT2: boolean,
   *   onSerialData: (event: Event) => void,
   *   onCleanupError?: (message: string) => void,
   * }} options
   */
  constructor({
    configurationCharacteristic,
    serialCharacteristic,
    simpleCommandCharacteristic,
    isAT2,
    onSerialData,
    onCleanupError = () => {},
  }) {
    this.configurationCharacteristic = configurationCharacteristic;
    this.simpleCommandCharacteristic = simpleCommandCharacteristic;
    this.isAT2 = isAT2;
    this.onCleanupError = onCleanupError;
    this.notifications = new BleCliSession({
      configurationCharacteristic,
      serialCharacteristic,
      onSerialData,
      onCleanupError,
    });
    this.cliEnableAttempted = false;
    this.closed = false;
    this.closePromise = null;
  }

  startConfigurationNotifications() {
    this.assertOpen();
    return this.notifications.startConfigurationNotifications();
  }

  /** @param {string} [operation] */
  readConfigurationNotification(operation = 'Bluetooth CLI configuration notification') {
    this.assertOpen();
    return this.notifications.readConfigurationNotification(operation);
  }

  stopConfigurationNotifications() {
    return this.notifications.stopConfigurationNotifications();
  }

  startSerialNotifications() {
    this.assertOpen();
    return this.notifications.startSerialNotifications();
  }

  stopSerialNotifications() {
    return this.notifications.stopSerialNotifications();
  }

  async enableCli() {
    this.assertOpen();
    this.cliEnableAttempted = true;

    if (this.isAT2) {
      await this.configurationCharacteristic.writeValueWithoutResponse(
        Uint8Array.of(abw.WR_WRITE_CONF, abw.BLE_CLI_ACTIVE, 0, 0, 0, 1),
      );
      return;
    }

    await this.simpleCommandCharacteristic.writeValue(Uint8Array.of(abw.WR_ENABLE_BLE_CLI));
    const response = await this.simpleCommandCharacteristic.readValue();
    if (response.getUint8(0) !== abw.WR_ENABLE_BLE_CLI) {
      throw new Error('Device rejected the request to enable BLE CLI.');
    }
  }

  close() {
    if (this.closePromise) return this.closePromise;
    this.closed = true;
    this.closePromise = (async () => {
      await this.cleanupStep(
        () => this.notifications.stopSerialNotifications(),
        'could not stop serial notifications',
      );
      if (this.cliEnableAttempted) {
        await this.cleanupStep(() => this.disableCli(), 'could not disable BLE CLI');
      }
      await this.cleanupStep(
        () => this.notifications.stopConfigurationNotifications(),
        'could not stop configuration notifications',
      );
      await this.cleanupStep(
        () => this.notifications.close(),
        'could not close notification session',
      );
    })();
    return this.closePromise;
  }

  closeLocalResources() {
    if (this.closePromise) return this.closePromise;
    this.closed = true;
    this.closePromise = this.cleanupStep(
      () => this.notifications.closeLocalResources(),
      'could not close local notification resources',
    );
    return this.closePromise;
  }

  async disableCli() {
    if (this.isAT2) {
      await this.configurationCharacteristic.writeValueWithoutResponse(
        Uint8Array.of(abw.WR_WRITE_CONF, abw.BLE_CLI_ACTIVE, 0, 0, 0, 0),
      );
      return;
    }

    await this.simpleCommandCharacteristic.writeValue(Uint8Array.of(abw.WR_DISABLE_BLE_CLI));
    const response = await this.simpleCommandCharacteristic.readValue();
    if (response.getUint8(0) !== abw.WR_DISABLE_BLE_CLI) {
      throw new Error('Device rejected the request to disable BLE CLI.');
    }
  }

  async cleanupStep(action, description) {
    try {
      await action();
    } catch (error) {
      try {
        this.onCleanupError(`${description}: ${error}`);
      } catch {
        // Cleanup remains best-effort even if its reporter fails.
      }
    }
  }

  assertOpen() {
    if (this.closed) throw new Error('Bluetooth CLI session is closed');
  }
}
