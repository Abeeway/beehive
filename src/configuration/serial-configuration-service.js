import { formatValue, isExportableParameter } from './configuration-format.js';

export class SerialConfigurationService {
  /**
   * @param {{
   *   executeCommand: (command: string) => Promise<{response: string}>,
   *   isAT2: boolean,
   *   onMessage?: (message: string) => void,
   * }} options
   */
  constructor({ executeCommand, isAT2, onMessage = () => {} }) {
    this.executeCommand = executeCommand;
    this.isAT2 = isAT2;
    this.onMessage = onMessage;
  }

  async open() {
    await this.run('sys log off');
  }

  async close() {
    await this.run('sys log on');
  }

  /** @param {import('./configuration-types.js').ConfigurationEntry} entry */
  async writeParameter(entry) {
    const id = entry.parameter.id.toString(16).padStart(4, '0');
    const { response } = await this.run(
      `config set 0x${id} ${formatCliValue(entry.parameter, entry.value)}`,
    );
    const accepted = responseContainsOk(response);
    return {
      accepted,
      message: accepted
        ? undefined
        : `> The device rejected parameter '${entry.sourceLine ?? entry.parameter.name}' (CLI response did not contain OK).`,
    };
  }

  /** @param {Array<{name: string, id: number, type?: 'i32' | 'string' | 'array'}>} parameters */
  async readParameters(parameters) {
    const { response } = await this.run(this.isAT2 ? 'config show' : 'config show all');
    const expectedParameters = this.isAT2
      ? parameters.filter((parameter) => parameter.id < 245 || parameter.id === 249)
      : parameters.filter(isExportableParameter);
    const result = this.isAT2
      ? parseAT2Response(response, expectedParameters)
      : parseAT3Response(response, expectedParameters);
    return { ...result, expectedCount: expectedParameters.length };
  }

  async save() {
    const { response } = await this.run('config save');
    const accepted = responseContainsOk(response);
    return {
      accepted,
      message: accepted
        ? '> Configuration settings have been saved.'
        : '> Failed to save configuration settings (CLI response did not contain OK).',
    };
  }

  async run(command) {
    this.onMessage(command);
    const result = await this.executeCommand(command);
    this.onMessage(result.response);
    return result;
  }
}

function responseContainsOk(response) {
  return response.split(/\r?\n/).some((line) => line.trim().toUpperCase() === 'OK');
}

/**
 * Configuration files quote byte arrays, but the AT3 CLI expects the array
 * literal itself (for example, {3b,00,07,03,00,00}).
 *
 * @param {{type?: 'i32' | 'string' | 'array'}} parameter
 * @param {number | string | number[]} value
 */
function formatCliValue(parameter, value) {
  const formatted = formatValue(parameter, value);
  return parameter.type === 'array' ? formatted.slice(1, -1) : formatted;
}

function parseAT2Response(response, parameters) {
  const byId = new Map(parameters.map((parameter) => [parameter.id, parameter]));
  const entries = [];
  const errors = [];

  for (const line of response.split(/\r?\n/)) {
    if (!line.startsWith(' ')) continue;
    const segments = line.trim().split(/\s+/);
    const id = Number.parseInt(segments[0], 10);
    if (!Number.isInteger(id) || (id >= 245 && id !== 249)) continue;
    const parameter = byId.get(id);
    const value = Number.parseInt(segments[4], 10);
    if (!parameter || !Number.isInteger(value)) {
      errors.push(`Unknown or invalid AT2 configuration line ignored: ${line}`);
      continue;
    }
    entries.push({ parameter, value });
  }
  return { entries, errors };
}

function parseAT3Response(response, parameters) {
  const byId = new Map(parameters.map((parameter) => [parameter.id, parameter]));
  const entries = [];
  const errors = [];

  for (const line of response.split(/\r?\n/)) {
    if (!/^\s+0x/i.test(line)) continue;
    const segments = line.trim().split(/\s+/);
    const id = Number.parseInt(segments[0], 16);
    const parameter = byId.get(id);
    if (!parameter) {
      errors.push(`Unknown parameter id ${segments[0]} has been ignored from the export.`);
      continue;
    }
    if (!isExportableParameter(parameter)) continue;

    const rawValue =
      segments[0].startsWith('0x05') || segments[0].startsWith('0x06') ? segments[6] : segments[5];
    const value = parseSerialValue(parameter, rawValue);
    if (value === undefined) {
      errors.push(`Invalid value for '${parameter.name}' has been ignored.`);
      continue;
    }
    entries.push({ parameter, value });
  }
  return { entries, errors };
}

function parseSerialValue(parameter, rawValue) {
  if (rawValue === undefined) return undefined;
  if (parameter.type === 'i32') {
    const value = Number.parseInt(rawValue, 10);
    return Number.isNaN(value) ? undefined : value;
  }
  if (parameter.type === 'string') return rawValue.replace(/^"|"$/g, '');
  const normalized = rawValue.replace(/\0/g, '').replace(/^"?\{|\}"?$/g, '');
  if (!normalized) return [];
  const bytes = normalized.split(',').map((byte) => Number.parseInt(byte, 16));
  return bytes.every((byte) => Number.isInteger(byte) && byte >= 0 && byte <= 255)
    ? bytes
    : undefined;
}
