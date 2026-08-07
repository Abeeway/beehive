// Some devices emit each hexadecimal byte as a two-character C string, leaving
// a NUL byte after every pair (for example `20\0 63\0 ...`). Accept either that
// observed encoding or the ordinary contiguous representation.
const DEV_EUI_FIELD_PATTERN = /\bDevEUI:[ \t]*((?:[0-9A-Fa-f]{2}\0?){8})(?=[ \t\r\n]|$)/;

/**
 * Extract the exact DevEUI field used by the existing device commands. The
 * field value must contain exactly 16 contiguous hexadecimal characters.
 *
 * @param {string} response
 * @returns {string | null}
 */
export function parseUsbDevEui(response) {
  const match = DEV_EUI_FIELD_PATTERN.exec(response);
  return match ? match[1].replaceAll('\0', '').toUpperCase() : null;
}

/**
 * Try the two identity commands supported by the existing application.
 *
 * @param {(command: string) => Promise<{response: string}>} executeCommand
 * @param {{onRejectedResponse?: (attempt: {command: string, response: string}) => void}} [options]
 */
export async function readUsbDevEui(executeCommand, { onRejectedResponse = () => {} } = {}) {
  for (const command of ['lora info', 'net lora info driver']) {
    const { response } = await executeCommand(command);
    const devEui = parseUsbDevEui(response);
    if (devEui) return devEui;
    onRejectedResponse({ command, response });
  }

  throw new Error(
    'USB device identity is invalid: neither identity command returned a DevEUI field containing exactly 16 hexadecimal characters.',
  );
}
