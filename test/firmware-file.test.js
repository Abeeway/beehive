import { describe, expect, it } from 'vitest';

import { readFirmwareFileChunks, validateFirmwareFile } from '../src/firmware-file.js';

describe('firmware file chunking', () => {
  it('rejects an empty firmware file', async () => {
    const file = new Blob([]);

    expect(() => validateFirmwareFile(file)).toThrow('selected firmware file is empty');
    await expect(collectChunks(file, 16)).rejects.toThrow('selected firmware file is empty');
  });

  it('preserves a one-byte firmware image containing zero', async () => {
    const chunks = await collectChunks(new Blob([Uint8Array.of(0)]), 16);

    expect(chunks).toEqual([{ offset: 0, bytes: [0] }]);
  });

  it('returns one complete 16-byte chunk', async () => {
    const bytes = Uint8Array.from({ length: 16 }, (_, index) => index);

    expect(await collectChunks(new Blob([bytes]), 16)).toEqual([{ offset: 0, bytes: [...bytes] }]);
  });

  it('preserves a trailing zero byte in a 17-byte firmware image', async () => {
    const bytes = Uint8Array.from({ length: 17 }, (_, index) => (index === 16 ? 0 : index + 1));

    expect(await collectChunks(new Blob([bytes]), 16)).toEqual([
      { offset: 0, bytes: [...bytes.slice(0, 16)] },
      { offset: 16, bytes: [0] },
    ]);
  });
});

async function collectChunks(file, chunkSize) {
  const chunks = [];
  for await (const { offset, bytes } of readFirmwareFileChunks(file, chunkSize)) {
    chunks.push({ offset, bytes: [...bytes] });
  }
  return chunks;
}
