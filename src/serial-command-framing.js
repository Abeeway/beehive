export const LOGIN_PROMPT = 'login:';
export const STARTUP_PROMPT = 'startup>';
export const USER_PROMPT = 'user>';
export const SUPER_PROMPT = 'super>';

const CLI_PROMPT_PATTERN = /(?:^|[\r\n])(user>|startup>|super>|login[^\r\n]*:)/gi;

/**
 * Locate a CLI prompt that starts a serial line.
 *
 * @param {string} text
 * @param {number} [startIndex]
 */
export function findCliPrompt(text, startIndex = 0) {
  CLI_PROMPT_PATTERN.lastIndex = startIndex;
  const match = CLI_PROMPT_PATTERN.exec(text);
  if (!match) return null;

  const promptText = match[1];
  const lowerCasePrompt = promptText.toLowerCase();
  const currentPrompt = lowerCasePrompt.startsWith('login') ? LOGIN_PROMPT : lowerCasePrompt;
  const promptStart = match.index + match[0].length - promptText.length;
  let endIndex = promptStart + promptText.length;
  while (text[endIndex] === ' ' || text[endIndex] === '\t') endIndex += 1;

  return { currentPrompt, promptStart, endIndex };
}

/**
 * Split one complete command response from accumulated serial input. For an
 * echoed command, prompts received before that echo are stale and cannot end
 * the current response.
 *
 * @param {string} buffer
 * @param {{command?: string, requireCommandEcho?: boolean}} [options]
 */
export function extractCliCommandResponse(
  buffer,
  { command = '', requireCommandEcho = command.length > 0 } = {},
) {
  let promptSearchStart = 0;
  if (requireCommandEcho) {
    const commandEchoIndex = buffer.indexOf(command);
    if (commandEchoIndex < 0) return null;
    promptSearchStart = commandEchoIndex + command.length;
  }

  const prompt = findCliPrompt(buffer, promptSearchStart);
  if (!prompt) return null;

  return {
    response: buffer.slice(0, prompt.endIndex),
    currentPrompt: prompt.currentPrompt,
    remainder: buffer.slice(prompt.endIndex),
  };
}
