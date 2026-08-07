import { describe, expect, it } from 'vitest';

import {
  formatValue,
  parseConfiguration,
  serializeConfiguration,
} from '../src/configuration/configuration-format.js';

const parameters = [
  { name: 'period', id: 0x0100, type: 'i32' },
  { name: 'server', id: 0x0101, type: 'string' },
  { name: 'mask', id: 0x0102, type: 'array' },
  { name: 'telemetry', id: 0x0c00, type: 'i32' },
];

describe('configuration format', () => {
  it('parses typed values and ignores comments and telemetry', () => {
    const result = parseConfiguration(
      'period = 42 # seconds\nserver = "example.com"\nmask = "{0a,ff}"\ntelemetry = 1\n',
      parameters,
      { isAT2: false },
    );

    expect(result.errors).toEqual([]);
    expect(result.entries.map(({ value }) => value)).toEqual([42, 'example.com', [0x0a, 0xff]]);
  });

  it('rejects malformed values without partially importing them', () => {
    const result = parseConfiguration(
      'period = 1x\nserver = "missing-end\nmask = "{0a,xyz}"\nunknown = 3',
      parameters,
      { isAT2: false },
    );

    expect(result.entries).toEqual([]);
    expect(result.errors).toHaveLength(4);
  });

  it('serializes values using the configuration file syntax', () => {
    expect(
      serializeConfiguration([
        { parameter: parameters[0], value: 42 },
        { parameter: parameters[1], value: 'example.com' },
        { parameter: parameters[2], value: [0x0a, 0xff] },
      ]),
    ).toBe('period = 42\nserver = "example.com"\nmask = "{0a,ff}"\n');
    expect(formatValue(parameters[2], [])).toBe('"{}"');
  });

  it('preserves hashes and equals signs inside quoted strings', () => {
    const result = parseConfiguration(
      'server = "https://example.com/path?token=a=b#result" # server address\n',
      parameters,
      { isAT2: false },
    );

    expect(result.errors).toEqual([]);
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0].value).toBe('https://example.com/path?token=a=b#result');
    expect(serializeConfiguration(result.entries)).toBe(
      'server = "https://example.com/path?token=a=b#result"\n',
    );
  });

  it('does not trim the contents of quoted strings', () => {
    const result = parseConfiguration('server = "  example.com  "\n', parameters, { isAT2: false });

    expect(result.errors).toEqual([]);
    expect(result.entries[0].value).toBe('  example.com  ');
  });

  it('still rejects additional unquoted assignment separators', () => {
    const result = parseConfiguration('server = example=invalid\n', parameters, { isAT2: false });

    expect(result.entries).toEqual([]);
    expect(result.errors).toHaveLength(1);
  });
});
