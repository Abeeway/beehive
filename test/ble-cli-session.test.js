import { afterEach, describe, expect, it, vi } from 'vitest';

import { BleCliSession } from '../src/ble-cli-session.js';

afterEach(() => vi.useRealTimers());

describe('BLE CLI session', () => {
  it('returns a configuration notification read result', async () => {
    const configuration = fakeCharacteristic();
    const session = createSession(configuration, fakeCharacteristic());
    const value = new DataView(Uint8Array.of(0, 1, 2, 3).buffer);

    await session.startConfigurationNotifications();
    const read = session.readConfigurationNotification();
    configuration.emit(value);

    await expect(read).resolves.toMatchObject({ value, done: false });
    await session.close();
  });

  it('times out a lost configuration notification and releases all resources', async () => {
    vi.useFakeTimers();
    const configuration = fakeCharacteristic();
    const serial = fakeCharacteristic();
    const session = createSession(configuration, serial);

    await session.startConfigurationNotifications();
    const read = session.readConfigurationNotification('config flags');
    const rejection = expect(read).rejects.toMatchObject({ name: 'DeviceTimeoutError' });

    await vi.advanceTimersByTimeAsync(10_000);
    await rejection;
    await session.close();

    expect(configuration.listenerCount()).toBe(0);
    expect(configuration.stopNotifications).toHaveBeenCalledOnce();
  });

  it('cleans the event reader when notification startup fails', async () => {
    const configuration = fakeCharacteristic({ startError: new Error('device lost') });
    const session = createSession(configuration, fakeCharacteristic());

    await expect(session.startConfigurationNotifications()).rejects.toThrow('device lost');

    expect(configuration.listenerCount()).toBe(0);
    expect(configuration.stopNotifications).toHaveBeenCalledOnce();
  });

  it('removes the serial listener and is safe to close repeatedly', async () => {
    const configuration = fakeCharacteristic();
    const serial = fakeCharacteristic();
    const onSerialData = vi.fn();
    const session = new BleCliSession({
      configurationCharacteristic: configuration,
      serialCharacteristic: serial,
      onSerialData,
    });

    await session.startSerialNotifications();
    serial.emit(new DataView(Uint8Array.of(1).buffer));
    await session.close();
    await session.close();

    expect(onSerialData).toHaveBeenCalledOnce();
    expect(serial.listenerCount()).toBe(0);
    expect(serial.stopNotifications).toHaveBeenCalledOnce();
  });

  it('cannot restart notifications after the session has closed', async () => {
    const session = createSession(fakeCharacteristic(), fakeCharacteristic());

    await session.close();

    await expect(session.startConfigurationNotifications()).rejects.toThrow('session is closed');
    await expect(session.startSerialNotifications()).rejects.toThrow('session is closed');
  });

  it('detaches local resources after disconnect without device operations', async () => {
    const configuration = fakeCharacteristic();
    const serial = fakeCharacteristic();
    const session = createSession(configuration, serial);

    await session.startConfigurationNotifications();
    await session.startSerialNotifications();
    await session.closeLocalResources();

    expect(configuration.listenerCount()).toBe(0);
    expect(serial.listenerCount()).toBe(0);
    expect(configuration.stopNotifications).not.toHaveBeenCalled();
    expect(serial.stopNotifications).not.toHaveBeenCalled();
    await expect(session.startSerialNotifications()).rejects.toThrow('session is closed');
  });

  it('continues cleanup when stopping one notification source fails', async () => {
    const cleanupErrors = [];
    const configuration = fakeCharacteristic({ stopError: new Error('already disconnected') });
    const serial = fakeCharacteristic();
    const session = new BleCliSession({
      configurationCharacteristic: configuration,
      serialCharacteristic: serial,
      onSerialData: vi.fn(),
      onCleanupError: (message) => cleanupErrors.push(message),
    });

    await session.startConfigurationNotifications();
    await session.startSerialNotifications();
    await session.close();

    expect(configuration.listenerCount()).toBe(0);
    expect(serial.listenerCount()).toBe(0);
    expect(serial.stopNotifications).toHaveBeenCalledOnce();
    expect(cleanupErrors[0]).toContain('already disconnected');
  });
});

function createSession(configuration, serial) {
  return new BleCliSession({
    configurationCharacteristic: configuration,
    serialCharacteristic: serial,
    onSerialData: vi.fn(),
  });
}

function fakeCharacteristic({ startError, stopError } = {}) {
  const listeners = new Set();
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
    stopNotifications: vi.fn(async () => {
      if (stopError) throw stopError;
    }),
    emit(value) {
      for (const listener of listeners) listener({ target: { value } });
    },
    listenerCount() {
      return listeners.size;
    },
  };
}
