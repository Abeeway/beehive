import { describe, expect, it } from 'vitest';

import {
  canForgetBluetoothDevice,
  getWebBluetoothUnavailableReason,
  hasWebBluetooth,
  hasWebSerial,
} from '../src/browser-capabilities.js';

describe('browser capability detection', () => {
  it('detects Bluetooth and Serial independently', () => {
    expect(hasWebBluetooth({ bluetooth: {} })).toBe(true);
    expect(hasWebBluetooth({ serial: {} })).toBe(false);
    expect(hasWebSerial({ serial: {} })).toBe(true);
    expect(hasWebSerial({ bluetooth: {} })).toBe(false);
  });

  it('allows Serial when Bluetooth is unavailable', () => {
    const navigatorApi = { serial: {} };

    expect(hasWebBluetooth(navigatorApi)).toBe(false);
    expect(hasWebSerial(navigatorApi)).toBe(true);
  });

  it('explains why Bluetooth cannot be used', () => {
    expect(getWebBluetoothUnavailableReason({ bluetooth: {} }, false)).toBe(
      'Web Bluetooth requires HTTPS or localhost.',
    );
    expect(getWebBluetoothUnavailableReason({}, true)).toBe(
      'Web Bluetooth is not supported or enabled in this browser.',
    );
    expect(getWebBluetoothUnavailableReason({ bluetooth: {} }, true)).toBeNull();
  });

  it('detects support for revoking a Bluetooth device permission', () => {
    expect(canForgetBluetoothDevice({ forget() {} })).toBe(true);
    expect(canForgetBluetoothDevice({})).toBe(false);
    expect(canForgetBluetoothDevice(null)).toBe(false);
  });
});
