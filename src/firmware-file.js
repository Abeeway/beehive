/**
 * Reject files that cannot contain a firmware image.
 *
 * @param {{size: number}} file
 */
export function validateFirmwareFile(file) {
  if (!file || !Number.isInteger(file.size) || file.size <= 0) {
    throw new Error('The selected firmware file is empty.');
  }
}

/**
 * Read a firmware file in explicit byte ranges without manufacturing an EOF
 * sentinel that could be confused with valid firmware data.
 *
 * @param {{size: number, slice: (start: number, end: number) => Blob}} file
 * @param {number} chunkSize
 * @returns {AsyncGenerator<{offset: number, bytes: Uint8Array}>}
 */
export async function* readFirmwareFileChunks(file, chunkSize) {
  validateFirmwareFile(file);
  if (!Number.isInteger(chunkSize) || chunkSize <= 0) {
    throw new Error('Firmware chunk size must be a positive integer.');
  }

  for (let offset = 0; offset < file.size; offset += chunkSize) {
    const end = Math.min(offset + chunkSize, file.size);
    const bytes = new Uint8Array(await file.slice(offset, end).arrayBuffer());
    if (bytes.byteLength !== end - offset) {
      throw new Error(`Could not read firmware bytes ${offset}-${end - 1}.`);
    }
    yield { offset, bytes };
  }
}
