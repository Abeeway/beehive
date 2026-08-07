import { describe, expect, it } from 'vitest';

import {
  decodePayloadHex,
  hexStringToArrayBuffer,
  sphericalToTiltDeg,
} from '../src/tilt-decoder.js';

describe('hexStringToArrayBuffer', () => {
  it('accepts hex strings with or without a prefix', () => {
    expect([...new Uint8Array(hexStringToArrayBuffer('0x00a1ff'))]).toEqual([0, 0xa1, 0xff]);
    expect([...new Uint8Array(hexStringToArrayBuffer('00A1FF'))]).toEqual([0, 0xa1, 0xff]);
  });
});

describe('decodePayloadHex', () => {
  it('decodes a motion-end event payload', () => {
    expect(decodePayloadHex('0a04628a00020017000203ec01')).toEqual({
      x: -23,
      y: 2,
      z: -1004,
    });
  });

  it('returns undefined for an unsupported message type', () => {
    expect(decodePayloadHex('010000000000')).toBeUndefined();
  });
});

describe('sphericalToTiltDeg', () => {
  it('converts an upright vector to right-angle tilts', () => {
    expect(sphericalToTiltDeg(0, 0)).toEqual({ tiltXDeg: 90, tiltZDeg: 90 });
  });
});
