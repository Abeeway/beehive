import { describe, expect, it } from 'vitest';

import { PARAMS, PARAMS_AT3 } from '../src/abw.js';

const VALID_TYPES = new Set(['i32', 'string', 'array']);

describe.each([
  ['AT2', PARAMS],
  ['AT3', PARAMS_AT3],
])('%s parameter schema', (_family, parameters) => {
  it('has unique names and IDs', () => {
    const names = parameters.map(({ name }) => name);
    const ids = parameters.map(({ id }) => id);

    expect(new Set(names).size).toBe(names.length);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('contains normalized names and valid numeric IDs', () => {
    for (const { name, id } of parameters) {
      expect(name).toBe(name.trim());
      expect(name).toMatch(/^[a-z][a-z0-9_]*$/);
      expect(Number.isInteger(id)).toBe(true);
      expect(id).toBeGreaterThanOrEqual(0);
      expect(id).toBeLessThanOrEqual(0xffff);
    }
  });
});

describe('AT3 parameter value types', () => {
  it('uses only supported types', () => {
    for (const parameter of PARAMS_AT3) {
      expect(parameter).toEqual({
        name: expect.any(String),
        id: expect.any(Number),
        type: expect.any(String),
      });
      expect(VALID_TYPES.has(parameter.type)).toBe(true);
    }
  });

  it('models timeout values as integers', () => {
    for (const { name, type } of PARAMS_AT3.filter(({ name }) => name.includes('timeout'))) {
      expect(type, name).toBe('i32');
    }
  });
});
