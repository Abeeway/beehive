import * as abw from '../abw.js';
import { withDeviceTimeout } from '../device-timeout.js';
import { isExportableParameter } from './configuration-format.js';

export class BluetoothConfigurationService {
  /**
   * @param {{
   *   configurationCharacteristic: any,
   *   saveCharacteristic: any,
   *   isAT2: boolean,
   * }} options
   */
  constructor({ configurationCharacteristic, saveCharacteristic, isAT2 }) {
    this.characteristic = configurationCharacteristic;
    this.saveCharacteristic = saveCharacteristic;
    this.isAT2 = isAT2;
    this.reader = null;
    this.stream = null;
    this.detachStreamListener = null;
    this.notificationsStartAttempted = false;
  }

  async open() {
    if (this.reader) throw new Error('Bluetooth configuration service is already open');

    try {
      const { stream, detach } = createCharacteristicValueStream(this.characteristic);
      this.stream = stream;
      this.detachStreamListener = detach;
      this.reader = stream.getReader();
      this.notificationsStartAttempted = true;
      await this.characteristic.startNotifications();
    } catch (error) {
      // Startup can fail after the event listener has been installed or after
      // notifications have partially started. Best-effort cleanup belongs here
      // so callers cannot accidentally leak those resources.
      await this.cleanupResources();
      throw error;
    }
  }

  async close() {
    const errors = await this.cleanupResources();
    if (errors.length === 1) throw errors[0];
    if (errors.length > 1) {
      throw new AggregateError(
        errors,
        'Failed to completely close Bluetooth configuration service',
      );
    }
  }

  async cleanupResources() {
    const reader = this.reader;
    const detachStreamListener = this.detachStreamListener;
    const shouldStopNotifications = this.notificationsStartAttempted;

    // Clear ownership first so cleanup remains idempotent and a later close()
    // does not operate on resources that are already being released.
    this.reader = null;
    this.stream = null;
    this.detachStreamListener = null;
    this.notificationsStartAttempted = false;

    const errors = [];
    if (reader) {
      try {
        await reader.cancel();
      } catch (error) {
        errors.push(error);
      }
      try {
        reader.releaseLock();
      } catch (error) {
        errors.push(error);
      }
    }

    // reader.cancel() normally detaches the listener through the stream's
    // cancel callback. Call detach explicitly as well in case cancellation
    // failed before that callback completed.
    if (detachStreamListener) {
      try {
        detachStreamListener();
      } catch (error) {
        errors.push(error);
      }
    }

    if (shouldStopNotifications) {
      try {
        await this.characteristic.stopNotifications();
      } catch (error) {
        errors.push(error);
      }
    }

    return errors;
  }

  /** @param {import('./configuration-types.js').ConfigurationEntry} entry */
  async writeParameter(entry) {
    let value = entry.value;
    let prefix = '';
    if (this.isAT2 && entry.parameter.name === 'config_flags') {
      value = /** @type {number} */ (value) & ~(1 << 20);
      prefix = 'Bit 20 of config_flags was cleared to keep the BLE connection open.\n';
    }

    const buffer = this.isAT2
      ? encodeAT2Write(entry.parameter.id, /** @type {number} */ (value))
      : encodeAT3Write(entry.parameter, value);

    await this.characteristic.writeValueWithoutResponse(buffer);
    const response = await this.readNotification();
    const status = response.getUint8(0);

    return {
      accepted: status === abw.NOTIF_CONF_SUCCESS,
      message: prefix + responseMessage(status, entry.sourceLine ?? entry.parameter.name),
    };
  }

  /** @param {Array<{name: string, id: number, type?: 'i32' | 'string' | 'array'}>} parameters */
  async readParameters(parameters) {
    const entries = [];
    const errors = [];
    const expectedParameters = parameters.filter(
      (parameter) => this.isAT2 || isExportableParameter(parameter),
    );

    for (const parameter of expectedParameters) {
      try {
        const value = await this.readParameter(parameter);
        entries.push({ parameter, value });
      } catch (error) {
        errors.push(`ERROR while reading '${parameter.name}': ${error}`);
      }
    }

    return { entries, errors, expectedCount: expectedParameters.length };
  }

  /** @param {{name: string, id: number, type?: 'i32' | 'string' | 'array'}} parameter */
  async readParameter(parameter) {
    const buffer = new ArrayBuffer(this.isAT2 ? 2 : 3);
    const request = new DataView(buffer);
    request.setUint8(0, abw.WR_READ_CONF);
    if (this.isAT2) request.setUint8(1, parameter.id);
    else request.setUint16(1, parameter.id);

    await this.characteristic.writeValueWithoutResponse(buffer);
    const response = await this.readNotification();

    if (this.isAT2) {
      if (response.getUint16(0) !== parameter.id)
        throw new Error('device returned a different parameter ID');
      return response.getInt32(2);
    }

    if (response.getUint8(0) !== abw.NOTIF_CONF_SUCCESS) {
      throw new Error(`device returned status ${response.getUint8(0)}`);
    }
    if (response.getUint16(1) !== parameter.id)
      throw new Error('device returned a different parameter ID');
    return decodeAT3Value(parameter, response);
  }

  async save() {
    if (this.isAT2) return { accepted: true };
    await this.saveCharacteristic.writeValue(Uint8Array.of(abw.WR_SAVE_CONFIG));
    const response = await this.saveCharacteristic.readValue();
    const saved = response.getUint8(0) === abw.WR_SAVE_CONFIG;
    return {
      accepted: saved,
      message: saved
        ? '> AT3 parameter settings have been saved.'
        : '> Failed to save AT3 parameter settings.',
    };
  }

  async readNotification() {
    if (!this.reader) throw new Error('Bluetooth configuration service is not open');
    const result = await withDeviceTimeout(
      this.reader.read(),
      'Bluetooth configuration notification',
    );
    if (result.done) throw new Error('configuration notification stream closed');
    return /** @type {DataView} */ (result.value);
  }
}

function encodeAT2Write(id, value) {
  const buffer = new ArrayBuffer(6);
  const view = new DataView(buffer);
  view.setUint8(0, abw.WR_WRITE_CONF);
  view.setUint8(1, id);
  view.setInt32(2, value);
  return buffer;
}

/**
 * @param {{id: number, type?: 'i32' | 'string' | 'array'}} parameter
 * @param {number | string | number[]} value
 */
function encodeAT3Write(parameter, value) {
  if (parameter.type === 'i32') {
    const buffer = new ArrayBuffer(8);
    const view = new DataView(buffer);
    view.setUint8(0, abw.WR_WRITE_CONF);
    view.setUint16(1, parameter.id);
    view.setUint8(3, abw.PARAM_TYPE_INTEGER);
    view.setInt32(4, /** @type {number} */ (value));
    return buffer;
  }

  const bytes =
    parameter.type === 'string'
      ? new TextEncoder().encode(/** @type {string} */ (value))
      : Uint8Array.from(/** @type {number[]} */ (value));
  const buffer = new ArrayBuffer(4 + bytes.byteLength);
  const view = new DataView(buffer);
  view.setUint8(0, abw.WR_WRITE_CONF);
  view.setUint16(1, parameter.id);
  view.setUint8(3, parameter.type === 'string' ? abw.PARAM_TYPE_STRING : abw.PARAM_TYPE_BYTEARRAY);
  new Uint8Array(buffer).set(bytes, 4);
  return buffer;
}

/** @param {{type?: 'i32' | 'string' | 'array'}} parameter @param {DataView} response */
function decodeAT3Value(parameter, response) {
  if (parameter.type === 'i32') return response.getInt32(4);
  const bytes = new Uint8Array(response.buffer, response.byteOffset + 4, response.byteLength - 4);
  if (parameter.type === 'string') return new TextDecoder('ascii').decode(bytes);
  return [...bytes];
}

function responseMessage(status, sourceLine) {
  switch (status) {
    case abw.NOTIF_CONF_SUCCESS:
      return `> Parameter sent and accepted: ${sourceLine}`;
    case abw.NOTIF_CONF_INVALID:
      return `> The parameter value was not accepted by the device: '${sourceLine}'`;
    case abw.NOTIF_CONF_VALUE_NOT_SUPPORTED:
      return `> The parameter value is not supported: '${sourceLine}'`;
    case abw.NOTIF_CONF_DATA_LENGTH_ERROR:
      return `> The length of the parameter is invalid: '${sourceLine}'`;
    default:
      return `> The device sent an invalid response to the parameter request: '${sourceLine}'`;
  }
}

function createCharacteristicValueStream(characteristic) {
  let listener;
  let listenerAttached = false;
  const detach = () => {
    if (!listenerAttached) return;
    characteristic.removeEventListener('characteristicvaluechanged', listener);
    listenerAttached = false;
  };
  const stream = new ReadableStream({
    start(controller) {
      listener = (event) => controller.enqueue(event.target.value);
      characteristic.addEventListener('characteristicvaluechanged', listener);
      listenerAttached = true;
    },
    cancel() {
      detach();
    },
  });
  return { stream, detach };
}
