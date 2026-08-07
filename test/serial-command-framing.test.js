import { describe, expect, it } from 'vitest';

import {
  USER_PROMPT,
  extractCliCommandResponse,
  findCliPrompt,
} from '../src/serial-command-framing.js';

describe('serial command framing', () => {
  it('ignores a stale prompt before the echoed command', () => {
    const firstChunk =
      '0d,00:07:58. (GNSS) TRACK-GPS\r\n' +
      '\ruser> lora info\r\r\n' +
      'Unknown: lora\r\nble config data dfu power';

    expect(extractCliCommandResponse(firstChunk, { command: 'lora info' })).toBeNull();

    const complete = extractCliCommandResponse(
      firstChunk + ' system wifi\r\nERROR\r\n\ruser> next-log',
      { command: 'lora info' },
    );
    expect(complete).toMatchObject({ currentPrompt: USER_PROMPT });
    expect(complete.response).toContain('Unknown: lora');
    expect(complete.response).toContain('ERROR');
    expect(complete.remainder).toBe('next-log');

    const secondResponse = extractCliCommandResponse(
      complete.remainder +
        '\r\nnet lora info driver\r\r\nDevEUI: 20635ff200000715\r\nOK\r\n\ruser> ',
      { command: 'net lora info driver' },
    );
    expect(secondResponse.response).toContain('DevEUI: 20635ff200000715');
    expect(secondResponse.currentPrompt).toBe(USER_PROMPT);
  });

  it('recognizes a prompt split across accumulated chunks', () => {
    expect(findCliPrompt('command\r\nus')).toBeNull();
    expect(findCliPrompt('command\r\nuser> ')).toMatchObject({ currentPrompt: USER_PROMPT });
  });

  it('does not treat prompt-like text in the middle of a line as a boundary', () => {
    expect(findCliPrompt('value="https://example/user>settings"')).toBeNull();
  });

  it('supports login responses whose command is not echoed', () => {
    expect(
      extractCliCommandResponse('Password accepted\r\nuser> ', {
        command: '123',
        requireCommandEcho: false,
      }),
    ).toMatchObject({ currentPrompt: USER_PROMPT });
  });
});
