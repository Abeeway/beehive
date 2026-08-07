import { afterEach, describe, expect, it, vi } from 'vitest';

import * as abw from '../src/abw.js';
import { BleDeviceCliSession } from '../src/ble-device-cli-session.js';
import { BleTiltSession } from '../src/ble-tilt-session.js';

afterEach(() => vi.useRealTimers());

describe('BLE tilt session', () => {
  it('owns notifications and disables AT2 CLI when closed', async () => {
    const cleanupOrder = [];
    const configuration = fakeCharacteristic({
      onStop: () => cleanupOrder.push('stop-configuration'),
      onWriteWithoutResponse: (value) => {
        if (value[1] === abw.BLE_CLI_ACTIVE && value.at(-1) === 0) {
          cleanupOrder.push('disable-cli');
        }
      },
    });
    const serial = fakeCharacteristic({ onStop: () => cleanupOrder.push('stop-serial') });
    const onSerialData = vi.fn();
    const session = createSession({ configuration, serial, onSerialData, isAT2: true });

    await session.startConfigurationNotifications();
    await session.enableCli();
    await session.startSerialNotifications();
    serial.emit(new DataView(Uint8Array.of(1).buffer));
    await session.close();
    await session.close();

    expect(onSerialData).toHaveBeenCalledOnce();
    expect(configuration.listenerCount()).toBe(0);
    expect(serial.listenerCount()).toBe(0);
    expect(configuration.stopNotifications).toHaveBeenCalledOnce();
    expect(serial.stopNotifications).toHaveBeenCalledOnce();
    expect(cleanupOrder).toEqual(['stop-serial', 'disable-cli', 'stop-configuration']);
  });

  it('continues notification cleanup when device-side CLI disable fails', async () => {
    const cleanupErrors = [];
    const configuration = fakeCharacteristic({
      onWriteWithoutResponse: (value) => {
        if (value[1] === abw.BLE_CLI_ACTIVE && value.at(-1) === 0) {
          throw new DOMException('device has been lost', 'NetworkError');
        }
      },
    });
    const serial = fakeCharacteristic();
    const session = createSession({
      configuration,
      serial,
      isAT2: true,
      onCleanupError: (message) => cleanupErrors.push(message),
    });

    await session.startConfigurationNotifications();
    await session.enableCli();
    await session.startSerialNotifications();
    await session.close();

    expect(configuration.stopNotifications).toHaveBeenCalledOnce();
    expect(serial.stopNotifications).toHaveBeenCalledOnce();
    expect(configuration.listenerCount()).toBe(0);
    expect(serial.listenerCount()).toBe(0);
    expect(cleanupErrors.some((message) => message.includes('could not disable BLE CLI'))).toBe(
      true,
    );
  });

  it('tears down the device-side CLI when serial notification startup fails', async () => {
    const configuration = fakeCharacteristic();
    const serial = fakeCharacteristic({
      startError: new DOMException('device has been lost', 'NetworkError'),
    });
    const session = createSession({ configuration, serial, isAT2: true });

    await session.startConfigurationNotifications();
    await session.enableCli();
    await expect(session.startSerialNotifications()).rejects.toMatchObject({
      name: 'NetworkError',
    });
    await session.close();

    expect(configuration.writeValueWithoutResponse.mock.calls.map(([value]) => [...value])).toEqual(
      [
        [abw.WR_WRITE_CONF, abw.BLE_CLI_ACTIVE, 0, 0, 0, 1],
        [abw.WR_WRITE_CONF, abw.BLE_CLI_ACTIVE, 0, 0, 0, 0],
      ],
    );
    expect(configuration.stopNotifications).toHaveBeenCalledOnce();
    expect(serial.stopNotifications).toHaveBeenCalledOnce();
    expect(configuration.listenerCount()).toBe(0);
    expect(serial.listenerCount()).toBe(0);
  });

  it('uses the timeout-protected notification reader', async () => {
    vi.useFakeTimers();
    const configuration = fakeCharacteristic();
    const session = createSession({
      configuration,
      serial: fakeCharacteristic(),
      isAT2: true,
    });
    await session.startConfigurationNotifications();

    const read = session.readConfigurationNotification();
    const rejection = expect(read).rejects.toMatchObject({ name: 'DeviceTimeoutError' });
    await vi.advanceTimersByTimeAsync(10_000);
    await rejection;
    await session.close();

    expect(configuration.listenerCount()).toBe(0);
    expect(configuration.stopNotifications).toHaveBeenCalledOnce();
  });

  it('enables and disables AT3 CLI through the simple command characteristic', async () => {
    const simpleCommand = fakeCharacteristic();
    const session = createSession({
      configuration: fakeCharacteristic(),
      serial: fakeCharacteristic(),
      simpleCommand,
      isAT2: false,
    });

    await session.enableCli();
    await session.close();

    expect(simpleCommand.writeValue.mock.calls.map(([value]) => [...value])).toEqual([
      [abw.WR_ENABLE_BLE_CLI],
      [abw.WR_DISABLE_BLE_CLI],
    ]);
  });

  it('rejects AT3 CLI activation and still attempts device-side cleanup', async () => {
    const cleanupErrors = [];
    const simpleCommand = fakeCharacteristic({ simpleResponse: 0xff });
    const session = new BleDeviceCliSession({
      configurationCharacteristic: fakeCharacteristic(),
      serialCharacteristic: fakeCharacteristic(),
      simpleCommandCharacteristic: simpleCommand,
      isAT2: false,
      onSerialData: vi.fn(),
      onCleanupError: (message) => cleanupErrors.push(message),
    });

    await expect(session.enableCli()).rejects.toThrow('rejected the request to enable BLE CLI');
    await session.close();

    expect(simpleCommand.writeValue.mock.calls.map(([value]) => [...value])).toEqual([
      [abw.WR_ENABLE_BLE_CLI],
      [abw.WR_DISABLE_BLE_CLI],
    ]);
    expect(cleanupErrors.some((message) => message.includes('could not disable BLE CLI'))).toBe(
      true,
    );
  });

  it('releases local resources after disconnect without disabling device-side CLI', async () => {
    const configuration = fakeCharacteristic();
    const serial = fakeCharacteristic();
    const simpleCommand = fakeCharacteristic();
    const session = new BleDeviceCliSession({
      configurationCharacteristic: configuration,
      serialCharacteristic: serial,
      simpleCommandCharacteristic: simpleCommand,
      isAT2: false,
      onSerialData: vi.fn(),
    });

    await session.startConfigurationNotifications();
    await session.enableCli();
    await session.startSerialNotifications();
    await session.closeLocalResources();

    expect(simpleCommand.writeValue.mock.calls.map(([value]) => [...value])).toEqual([
      [abw.WR_ENABLE_BLE_CLI],
    ]);
    expect(configuration.stopNotifications).not.toHaveBeenCalled();
    expect(serial.stopNotifications).not.toHaveBeenCalled();
    expect(configuration.listenerCount()).toBe(0);
    expect(serial.listenerCount()).toBe(0);
  });
});

function createSession({
  configuration,
  serial,
  simpleCommand = fakeCharacteristic(),
  isAT2,
  onSerialData = vi.fn(),
  onCleanupError = vi.fn(),
}) {
  return new BleTiltSession({
    configurationCharacteristic: configuration,
    serialCharacteristic: serial,
    simpleCommandCharacteristic: simpleCommand,
    isAT2,
    onSerialData,
    onCleanupError,
  });
}

function fakeCharacteristic({
  onStop = () => {},
  onWriteWithoutResponse = () => {},
  simpleResponse,
  startError,
} = {}) {
  const listeners = new Set();
  let lastSimpleCommand = 0;
  return {
    addEventListener(_eventName, listener) {
      listeners.add(listener);
    },
    removeEventListener(_eventName, listener) {
      listeners.delete(listener);
    },
    startNotifications: vi.fn(async () => {
      if (startError) throw startError;
    }),
    stopNotifications: vi.fn(async () => onStop()),
    writeValueWithoutResponse: vi.fn(async (value) => onWriteWithoutResponse(value)),
    writeValue: vi.fn(async (value) => {
      lastSimpleCommand = value[0];
    }),
    readValue: vi.fn(
      async () => new DataView(Uint8Array.of(simpleResponse ?? lastSimpleCommand).buffer),
    ),
    emit(value) {
      for (const listener of listeners) listener({ target: { value } });
    },
    listenerCount() {
      return listeners.size;
    },
  };
}
