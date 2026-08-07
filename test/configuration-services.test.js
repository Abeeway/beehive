import { describe, expect, it, vi } from 'vitest';

import { BluetoothConfigurationService } from '../src/configuration/bluetooth-configuration-service.js';
import { SerialConfigurationService } from '../src/configuration/serial-configuration-service.js';

describe('SerialConfigurationService', () => {
  it('owns CLI command formatting and session lifecycle', async () => {
    const executeCommand = vi.fn(async (command) => ({ response: `${command}\nOK\nuser>` }));
    const service = new SerialConfigurationService({ executeCommand, isAT2: false });

    await service.open();
    await service.writeParameter({
      parameter: { name: 'mask', id: 0x0102, type: 'array' },
      value: [0x0a, 0xff],
    });
    await service.save();
    await service.close();

    expect(executeCommand.mock.calls.map(([command]) => command)).toEqual([
      'sys log off',
      'config set 0x0102 {0a,ff}',
      'config save',
      'sys log on',
    ]);
  });

  it('sends an exported byte array using AT3 CLI syntax', async () => {
    const executeCommand = vi.fn(async () => ({ response: 'OK' }));
    const service = new SerialConfigurationService({ executeCommand, isAT2: false });

    const result = await service.writeParameter({
      parameter: { name: 'core_notif_enable', id: 0x0102, type: 'array' },
      value: [0x3b, 0x00, 0x07, 0x03, 0x00, 0x00],
    });

    expect(executeCommand).toHaveBeenCalledWith('config set 0x0102 {3b,00,07,03,00,00}');
    expect(result.accepted).toBe(true);
  });

  it('rejects a serial write whose CLI response does not contain an OK line', async () => {
    const service = new SerialConfigurationService({
      executeCommand: vi.fn(async () => ({ response: 'ERROR: invalid value\nuser>' })),
      isAT2: false,
    });

    await expect(
      service.writeParameter({
        parameter: { name: 'period', id: 0x0100, type: 'i32' },
        value: 30,
      }),
    ).resolves.toMatchObject({ accepted: false });
  });

  it('converts AT3 CLI output into typed entries', async () => {
    const response = [
      '  0x0100 one two three four 30',
      '  0x0101 one two three four example.com',
      '  0x0500 one two three four five {0a,ff}',
    ].join('\n');
    const service = new SerialConfigurationService({
      executeCommand: vi.fn(async () => ({ response })),
      isAT2: false,
    });
    const parameters = [
      { name: 'period', id: 0x0100, type: 'i32' },
      { name: 'server', id: 0x0101, type: 'string' },
      { name: 'mask', id: 0x0500, type: 'array' },
    ];

    const result = await service.readParameters(parameters);

    expect(result.errors).toEqual([]);
    expect(result.entries.map(({ value }) => value)).toEqual([30, 'example.com', [0x0a, 0xff]]);
  });
});

describe('BluetoothConfigurationService', () => {
  it('owns AT3 GATT encoding and notification cleanup', async () => {
    const characteristic = createFakeCharacteristic();
    const saveCharacteristic = {
      writeValue: vi.fn(async () => {}),
      readValue: vi.fn(async () => new DataView(Uint8Array.of(5).buffer)),
    };
    const service = new BluetoothConfigurationService({
      configurationCharacteristic: characteristic,
      saveCharacteristic,
      isAT2: false,
    });

    await service.open();
    const result = await service.writeParameter({
      parameter: { name: 'period', id: 0x0100, type: 'i32' },
      value: 30,
      sourceLine: 'period = 30',
    });
    await service.close();

    const request = new DataView(characteristic.lastWrite);
    expect(request.getUint8(0)).toBe(1);
    expect(request.getUint16(1)).toBe(0x0100);
    expect(request.getUint8(3)).toBe(1);
    expect(request.getInt32(4)).toBe(30);
    expect(result.accepted).toBe(true);
    expect(characteristic.stopNotifications).toHaveBeenCalledOnce();
    expect(characteristic.listener).toBeNull();
  });

  it('returns an explicit rejection for a BLE write rejected by the device', async () => {
    const characteristic = createFakeCharacteristic({ responseStatus: 2 });
    const service = new BluetoothConfigurationService({
      configurationCharacteristic: characteristic,
      saveCharacteristic: {},
      isAT2: false,
    });
    await service.open();

    const result = await service.writeParameter({
      parameter: { name: 'period', id: 0x0100, type: 'i32' },
      value: 30,
    });

    expect(result.accepted).toBe(false);
    expect(result.message).toContain('not supported');
    await service.close();
  });

  it('times out when a configuration notification is lost', async () => {
    vi.useFakeTimers();
    const characteristic = createFakeCharacteristic({ respond: false });
    const service = new BluetoothConfigurationService({
      configurationCharacteristic: characteristic,
      saveCharacteristic: {},
      isAT2: false,
    });
    await service.open();

    const write = service.writeParameter({
      parameter: { name: 'period', id: 0x0100, type: 'i32' },
      value: 30,
    });
    const rejection = expect(write).rejects.toMatchObject({ name: 'DeviceTimeoutError' });
    await vi.advanceTimersByTimeAsync(10_000);
    await rejection;
    await service.close();
    vi.useRealTimers();
  });

  it('cleans up its listener when notification startup fails', async () => {
    const startError = new DOMException('device has been lost', 'NetworkError');
    const characteristic = createFakeCharacteristic({ startError });
    const service = new BluetoothConfigurationService({
      configurationCharacteristic: characteristic,
      saveCharacteristic: {},
      isAT2: false,
    });

    await expect(service.open()).rejects.toBe(startError);

    expect(characteristic.listener).toBeNull();
    expect(characteristic.stopNotifications).toHaveBeenCalledOnce();
    expect(service.reader).toBeNull();
  });

  it('continues closing notifications when reader cancellation fails', async () => {
    const cancelError = new Error('failed to cancel notification reader');
    const characteristic = createFakeCharacteristic({ removeErrorOnce: cancelError });
    const service = new BluetoothConfigurationService({
      configurationCharacteristic: characteristic,
      saveCharacteristic: {},
      isAT2: false,
    });
    await service.open();

    await expect(service.close()).rejects.toBe(cancelError);

    expect(characteristic.listener).toBeNull();
    expect(characteristic.stopNotifications).toHaveBeenCalledOnce();
    expect(service.reader).toBeNull();
  });
});

function createFakeCharacteristic({
  respond = true,
  responseStatus = 0,
  startError,
  removeErrorOnce,
} = {}) {
  let removeError = removeErrorOnce;
  return {
    listener: null,
    lastWrite: null,
    addEventListener(_name, listener) {
      this.listener = listener;
    },
    removeEventListener(_name, listener) {
      if (this.listener === listener) this.listener = null;
      if (removeError) {
        const error = removeError;
        removeError = null;
        throw error;
      }
    },
    startNotifications: vi.fn(async () => {
      if (startError) throw startError;
    }),
    stopNotifications: vi.fn(async () => {}),
    async writeValueWithoutResponse(buffer) {
      this.lastWrite = buffer;
      if (respond) {
        queueMicrotask(() => {
          this.listener({
            target: { value: new DataView(Uint8Array.of(responseStatus).buffer) },
          });
        });
      }
    },
  };
}
