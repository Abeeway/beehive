export function parseAccelerationResponse(response) {
  const xIndex = response.indexOf('x:');
  const yIndex = response.indexOf('y:');
  const zIndex = response.indexOf('z:');
  if (xIndex < 0 || yIndex < 0 || zIndex < 0 || !(xIndex < yIndex && yIndex < zIndex)) {
    return null;
  }

  const x = firstInteger(response.slice(xIndex + 2, yIndex));
  const y = firstInteger(response.slice(yIndex + 2, zIndex));
  const z = firstInteger(response.slice(zIndex + 2));
  if (x === null || y === null || z === null) return null;
  return { x, y, z };
}

export function formatTiltAngle(value) {
  return (value !== undefined ? `${value.toFixed(1)}°` : '').padEnd(7, ' ');
}

/**
 * Accumulate a delimited CLI response across arbitrary transport chunks.
 * Any bytes following the delimiter are retained for the next response.
 *
 * @param {string} delimiter
 */
export function createDelimitedResponseAccumulator(delimiter) {
  if (!delimiter) throw new Error('A response delimiter is required');
  let buffer = '';

  return {
    /** @param {string} chunk */
    push(chunk) {
      buffer += chunk;
      const delimiterIndex = buffer.indexOf(delimiter);
      if (delimiterIndex < 0) return null;

      const responseEnd = delimiterIndex + delimiter.length;
      const response = buffer.slice(0, responseEnd);
      buffer = buffer.slice(responseEnd);
      return response;
    },
    reset() {
      buffer = '';
    },
  };
}

function firstInteger(value) {
  const match = value.match(/[+-]?\d+/);
  return match ? Number.parseInt(match[0], 10) : null;
}
