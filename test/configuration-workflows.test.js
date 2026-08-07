import { describe, expect, it, vi } from 'vitest';

import {
  exportConfiguration,
  formatExportStatus,
  importConfiguration,
} from '../src/configuration/configuration-workflows.js';

const parameter = { name: 'period', id: 0x0100, type: 'i32' };

function createFakeService() {
  return {
    open: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    writeParameter: vi.fn(async () => ({ accepted: true, message: 'written' })),
    readParameters: vi.fn(async () => ({
      entries: [{ parameter, value: 30 }],
      errors: [],
    })),
    save: vi.fn(async () => ({ accepted: true, message: 'saved' })),
  };
}

describe('configuration workflows', () => {
  it('imports through a capability service and saves once', async () => {
    const service = createFakeService();
    const messages = [];

    const result = await importConfiguration(service, 'period = 30', {
      parameters: [parameter],
      isAT2: false,
      onMessage: (message) => messages.push(message),
    });

    expect(result).toEqual({
      imported: 1,
      rejected: 0,
      fileRejected: 0,
      deviceRejected: 0,
      saved: true,
      success: true,
    });
    expect(service.writeParameter).toHaveBeenCalledWith({
      parameter,
      value: 30,
      sourceLine: 'period = 30',
    });
    expect(service.save).toHaveBeenCalledOnce();
    expect(messages).toEqual(['written', 'saved']);
  });

  it('counts rejected device writes and does not save partial settings', async () => {
    const secondParameter = { name: 'statusPeriod', id: 0x0101, type: 'i32' };
    const service = createFakeService();
    service.writeParameter
      .mockResolvedValueOnce({ accepted: true, message: 'first accepted' })
      .mockResolvedValueOnce({ accepted: false, message: 'second rejected' });

    const result = await importConfiguration(service, 'period = 30\nstatusPeriod = 60', {
      parameters: [parameter, secondParameter],
      isAT2: false,
    });

    expect(result).toMatchObject({
      imported: 1,
      rejected: 1,
      deviceRejected: 1,
      saved: false,
      success: false,
    });
    expect(service.save).not.toHaveBeenCalled();
  });

  it('reports an unsuccessful import when saving is rejected', async () => {
    const service = createFakeService();
    service.save.mockResolvedValue({ accepted: false, message: 'save rejected' });

    const result = await importConfiguration(service, 'period = 30', {
      parameters: [parameter],
      isAT2: false,
    });

    expect(result).toMatchObject({
      imported: 1,
      rejected: 0,
      saved: false,
      success: false,
    });
    expect(service.save).toHaveBeenCalledOnce();
  });

  it('always closes the service when an import fails', async () => {
    const service = createFakeService();
    service.writeParameter.mockRejectedValue(new Error('device failed'));

    await expect(
      importConfiguration(service, 'period = 30', {
        parameters: [parameter],
        isAT2: false,
      }),
    ).rejects.toThrow('device failed');
    expect(service.close).toHaveBeenCalledOnce();
  });

  it('closes the service when import session startup fails', async () => {
    const service = createFakeService();
    const startError = new DOMException('device has been lost', 'NetworkError');
    service.open.mockRejectedValue(startError);

    await expect(
      importConfiguration(service, 'period = 30', {
        parameters: [parameter],
        isAT2: false,
      }),
    ).rejects.toBe(startError);

    expect(service.close).toHaveBeenCalledOnce();
    expect(service.writeParameter).not.toHaveBeenCalled();
  });

  it('does not hide an import error when closing the session also fails', async () => {
    const service = createFakeService();
    service.writeParameter.mockRejectedValue(new Error('device was disconnected'));
    service.close.mockRejectedValue(new DOMException('device has been lost', 'NetworkError'));
    const messages = [];

    await expect(
      importConfiguration(service, 'period = 30', {
        parameters: [parameter],
        isAT2: false,
        onMessage: (message) => messages.push(message),
      }),
    ).rejects.toThrow('device was disconnected');
    expect(messages.at(-1)).toContain('Failed to restore the configuration session');
  });

  it('exports values returned by a capability service', async () => {
    const service = createFakeService();

    await expect(exportConfiguration(service, [parameter])).resolves.toEqual({
      contents: 'period = 30\n',
      exportedCount: 1,
      expectedCount: 1,
      omittedCount: 0,
      issues: [],
      complete: true,
    });
    expect(service.open).toHaveBeenCalledOnce();
    expect(service.close).toHaveBeenCalledOnce();
  });

  it('returns a saveable partial export with an explicit warning', async () => {
    const unavailableParameter = { name: 'firmwareOnly', id: 0x0101, type: 'i32' };
    const service = createFakeService();
    service.readParameters.mockResolvedValue({
      entries: [{ parameter, value: 30 }],
      errors: ["ERROR while reading 'firmwareOnly': unsupported parameter"],
      expectedCount: 2,
    });

    const result = await exportConfiguration(service, [parameter, unavailableParameter]);

    expect(result).toEqual({
      contents: 'period = 30\n',
      exportedCount: 1,
      expectedCount: 2,
      omittedCount: 1,
      issues: ["ERROR while reading 'firmwareOnly': unsupported parameter"],
      complete: false,
    });
    expect(formatExportStatus(result)).toBe(
      'WARNING: Partial configuration exported: 1 of 2 expected parameters. The remaining 1 may not be supported by this device. 1 read or parsing issue was reported.',
    );
  });

  it('rejects an empty export after closing the service', async () => {
    const service = createFakeService();
    service.readParameters.mockResolvedValue({ entries: [], errors: [], expectedCount: 1 });

    await expect(exportConfiguration(service, [parameter])).rejects.toThrow(
      'Device returned no exportable configuration parameters. No file was created.',
    );

    expect(service.close).toHaveBeenCalledOnce();
  });

  it('closes the service when export session startup fails', async () => {
    const service = createFakeService();
    const startError = new DOMException('device has been lost', 'NetworkError');
    service.open.mockRejectedValue(startError);

    await expect(exportConfiguration(service, [parameter])).rejects.toBe(startError);

    expect(service.close).toHaveBeenCalledOnce();
    expect(service.readParameters).not.toHaveBeenCalled();
  });
});
