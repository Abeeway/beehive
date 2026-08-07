/** @typedef {import('./configuration-types.js').ConfigurationEntry} ConfigurationEntry */

const ARRAY_PATTERN = /^"\{([0-9a-fA-F]{2}(?:,[0-9a-fA-F]{2})*)?\}"$/;

/**
 * Parse an Abeeway configuration file without performing device I/O.
 *
 * @param {string} contents
 * @param {Array<{name: string, id: number, type?: 'i32' | 'string' | 'array'}>} parameters
 * @param {{ isAT2: boolean }} options
 */
export function parseConfiguration(contents, parameters, { isAT2 }) {
  const parametersByName = new Map(parameters.map((parameter) => [parameter.name, parameter]));
  /** @type {ConfigurationEntry[]} */
  const entries = [];
  /** @type {string[]} */
  const errors = [];

  for (const sourceLine of contents.split(/\r?\n/)) {
    const parsedLine = splitConfigurationLine(sourceLine);
    if (parsedLine.empty) continue;
    if (parsedLine.error) {
      errors.push(`ERROR IN CONFIGURATION FILE (invalid format): ${sourceLine}\n> Line ignored`);
      continue;
    }

    const { name, rawValue } = parsedLine;
    const parameter = parametersByName.get(name);

    if (!parameter) {
      errors.push(`ERROR IN CONFIGURATION FILE (unknown parameter): ${sourceLine}\n> Line ignored`);
      continue;
    }

    if (!isAT2 && parameter.id >> 8 === 0x0c) continue;

    const parsed = parseParameterValue(parameter, rawValue, isAT2);
    if (!parsed.ok) {
      errors.push(`ERROR IN CONFIGURATION FILE (${parsed.error}): ${sourceLine}\n> Line ignored`);
      continue;
    }

    entries.push({ parameter, value: parsed.value, sourceLine });
  }

  return { entries, errors };
}

/**
 * Split an assignment at unquoted syntax characters. A hash starts a comment
 * and an equals sign separates the name from the value only when outside a
 * quoted string.
 *
 * @param {string} sourceLine
 * @returns {{empty: boolean, error: string | null, name: string, rawValue: string}}
 */
function splitConfigurationLine(sourceLine) {
  let quoted = false;
  let separator = -1;
  let contentEnd = sourceLine.length;

  for (let index = 0; index < sourceLine.length; index += 1) {
    const character = sourceLine[index];

    if (character === '"') {
      quoted = !quoted;
      continue;
    }
    if (quoted) continue;
    if (character === '#') {
      contentEnd = index;
      break;
    }
    if (character === '=') {
      if (separator >= 0) {
        return invalidLine('multiple assignment separators');
      }
      separator = index;
    }
  }

  const content = sourceLine.slice(0, contentEnd);
  if (!content.trim()) return { empty: true, error: null, name: '', rawValue: '' };
  if (quoted) return invalidLine('unterminated quoted string');
  if (separator < 0 || separator >= contentEnd) {
    return invalidLine('missing assignment separator');
  }

  return {
    empty: false,
    error: null,
    name: sourceLine.slice(0, separator).trim(),
    rawValue: sourceLine.slice(separator + 1, contentEnd).trim(),
  };
}

/** @param {string} error */
function invalidLine(error) {
  return { empty: false, error, name: '', rawValue: '' };
}

/**
 * @param {{name: string, type?: 'i32' | 'string' | 'array'}} parameter
 * @param {string} rawValue
 * @param {boolean} isAT2
 */
function parseParameterValue(parameter, rawValue, isAT2) {
  if (isAT2 || parameter.type === 'i32') {
    if (!/^[+-]?\d+$/.test(rawValue)) return { ok: false, error: 'invalid number format' };
    const value = Number.parseInt(rawValue, 10);
    if (!Number.isSafeInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
      return { ok: false, error: 'integer is outside the signed 32-bit range' };
    }
    return { ok: true, value };
  }

  if (parameter.type === 'string') {
    if (!(rawValue.startsWith('"') && rawValue.endsWith('"'))) {
      return { ok: false, error: 'expected a quoted string' };
    }
    return { ok: true, value: rawValue.slice(1, -1) };
  }

  if (parameter.type === 'array') {
    const match = rawValue.match(ARRAY_PATTERN);
    if (!match) return { ok: false, error: 'expected format "{aa,bb,cc,...}"' };
    const value = match[1] ? match[1].split(',').map((byte) => Number.parseInt(byte, 16)) : [];
    return { ok: true, value };
  }

  return { ok: false, error: `unsupported parameter type for ${parameter.name}` };
}

/** @param {ConfigurationEntry[]} entries */
export function serializeConfiguration(entries) {
  return (
    entries
      .map(({ parameter, value }) => `${parameter.name} = ${formatValue(parameter, value)}`)
      .join('\n') + (entries.length ? '\n' : '')
  );
}

/**
 * @param {{type?: 'i32' | 'string' | 'array'}} parameter
 * @param {number | string | number[]} value
 */
export function formatValue(parameter, value) {
  if (parameter.type === 'string') return `"${value}"`;
  if (parameter.type === 'array') {
    const bytes = /** @type {number[]} */ (value);
    return `"{${bytes.map((byte) => byte.toString(16).padStart(2, '0')).join(',')}}"`;
  }
  return String(value);
}

/** @param {{id: number}} parameter */
export function isExportableParameter(parameter) {
  return parameter.id >= 0x10 && parameter.id !== 0x010e;
}
