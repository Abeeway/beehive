import { describe, expect, it, vi } from 'vitest';

import { parseUsbDevEui, readUsbDevEui } from '../src/usb-device-identity.js';

describe('USB device identity', () => {
  it('parses exactly 16 hexadecimal characters from the DevEUI field', () => {
    expect(parseUsbDevEui('lora info\r\nDevEUI: 20635ff200000715\r\nuser>')).toBe(
      '20635FF200000715',
    );
  });

  it('parses the observed AT3 driver response', () => {
    const response = [
      'net lora info driver',
      'LoRa driver information',
      ' Versions',
      '  LoRa: 1.0.4.1',
      '  Regional: 1.0.3.2',
      '  Modem: 4.1.0',
      '  Chip. HW: 34. Type: 1, FW: 0x308',
      ' EUIs',
      '  DevEUI: 20635ff200000715',
      '  JoinEUI: f03d29ac71010001',
      '  LR11XX UID: 0016c001f00910ac',
      ' MAC',
      '  Region: EU868',
      '  TX strategy: Custom',
      '  State: Idle',
      '  Joined: yes',
      'OK',
      'user> ',
    ].join('\r\n');

    expect(parseUsbDevEui(response)).toBe('20635FF200000715');
  });

  it('parses the observed NUL-terminated byte-pair encoding', () => {
    const response =
      'net lora info driver\r\r\n EUIs\r\n' +
      '  DevEUI: 20\x0063\x005f\x00f2\x0000\x0000\x007c\x002f\x00\r\n' +
      '  JoinEUI: f0\x003d\x0029\x00ac\x0071\x0001\x0000\x0001\x00\r\n' +
      'OK\r\n\ruser> ';

    expect(parseUsbDevEui(response)).toBe('20635FF200007C2F');
  });

  it.each([
    ['missing marker', '20635FF200000715\r\nuser>'],
    ['too short', 'DevEUI: 20635FF20000071\r\nuser>'],
    ['too long', 'DevEUI: 20635FF2000007150\r\nuser>'],
    ['non-hexadecimal', 'DevEUI: 20635FF20000071Z\r\nuser>'],
    ['separated digits', 'DevEUI: 20 63 5F F2 00 00 07 15\r\nuser>'],
  ])('rejects a response with a %s', (_description, response) => {
    expect(parseUsbDevEui(response)).toBeNull();
  });

  it('uses the second existing command when the first response is malformed', async () => {
    const executeCommand = vi
      .fn()
      .mockResolvedValueOnce({ response: 'lora info\r\nUnknown command\r\nuser>' })
      .mockResolvedValueOnce({
        response: 'net lora info driver\r\nDevEUI: ABF2000000000715\r\nuser>',
      });

    await expect(readUsbDevEui(executeCommand)).resolves.toBe('ABF2000000000715');
    expect(executeCommand).toHaveBeenNthCalledWith(1, 'lora info');
    expect(executeCommand).toHaveBeenNthCalledWith(2, 'net lora info driver');
  });

  it('rejects identity detection when both responses are malformed', async () => {
    const executeCommand = vi
      .fn()
      .mockResolvedValueOnce({ response: 'first device response' })
      .mockResolvedValueOnce({ response: 'second device response' });

    await expect(readUsbDevEui(executeCommand)).rejects.toThrow(
      'neither identity command returned a DevEUI field containing exactly 16 hexadecimal characters',
    );
  });

  it('reports each rejected response for device-format diagnostics', async () => {
    const attempts = [];
    const executeCommand = vi
      .fn()
      .mockResolvedValueOnce({ response: 'first device response' })
      .mockResolvedValueOnce({ response: 'second device response' });

    await expect(
      readUsbDevEui(executeCommand, {
        onRejectedResponse: (attempt) => attempts.push(attempt),
      }),
    ).rejects.toThrow('USB device identity is invalid');

    expect(attempts).toEqual([
      { command: 'lora info', response: 'first device response' },
      { command: 'net lora info driver', response: 'second device response' },
    ]);
  });
});
