import { describe, expect, it } from 'vitest';

import { decodeTemperatureCelsius, decodeTxPowerLevel } from '../src/ble-get-device-info.js';

describe('Bluetooth device information decoding', () => {
  it('decodes TX power as a signed 8-bit value', () => {
    const value = new DataView(Uint8Array.of(0xfc).buffer);

    expect(decodeTxPowerLevel(value)).toBe(-4);
  });

  it('decodes signed little-endian temperatures in tenths of a degree', () => {
    const negative = new DataView(new ArrayBuffer(2));
    negative.setInt16(0, -42, true);
    const positive = new DataView(new ArrayBuffer(2));
    positive.setInt16(0, 253, true);

    expect(decodeTemperatureCelsius(negative)).toBe(-4.2);
    expect(decodeTemperatureCelsius(positive)).toBe(25.3);
  });
});
