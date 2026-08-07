import { parseConfiguration, serializeConfiguration } from './configuration-format.js';

/**
 * @param {import('./configuration-types.js').ConfigurationService} service
 * @param {string} contents
 * @param {{
 *   parameters: Array<{name: string, id: number, type?: 'i32' | 'string' | 'array'}>,
 *   isAT2: boolean,
 *   onMessage?: (message: string) => void,
 * }} options
 */
export async function importConfiguration(
  service,
  contents,
  { parameters, isAT2, onMessage = () => {} },
) {
  const { entries, errors } = parseConfiguration(contents, parameters, { isAT2 });
  errors.forEach(onMessage);

  let operationError;
  let imported = 0;
  let deviceRejected = 0;
  let saved = false;
  try {
    await service.open();
    for (const entry of entries) {
      const result = await service.writeParameter(entry);
      if (result.message) onMessage(result.message);
      if (result.accepted) imported += 1;
      else deviceRejected += 1;
    }

    if (entries.length > 0 && deviceRejected === 0) {
      const result = await service.save();
      saved = result.accepted;
      if (result.message) onMessage(result.message);
    } else if (deviceRejected > 0) {
      onMessage('> Configuration was not saved because one or more parameters were rejected.');
    }
  } catch (error) {
    operationError = error;
  } finally {
    try {
      await service.close();
    } catch (error) {
      if (!operationError) operationError = error;
      else onMessage(`Failed to restore the configuration session: ${error}`);
    }
  }

  if (operationError) throw operationError;

  const rejected = errors.length + deviceRejected;
  return {
    imported,
    rejected,
    fileRejected: errors.length,
    deviceRejected,
    saved,
    success: entries.length > 0 && rejected === 0 && saved,
  };
}

/**
 * @param {import('./configuration-types.js').ConfigurationService} service
 * @param {Array<{name: string, id: number, type?: 'i32' | 'string' | 'array'}>} parameters
 * @param {{onMessage?: (message: string) => void}} [options]
 */
export async function exportConfiguration(service, parameters, { onMessage = () => {} } = {}) {
  let operationError;
  let entries = [];
  let errors = [];
  let expectedCount = parameters.length;
  try {
    await service.open();
    const readResult = await service.readParameters(parameters);
    entries = readResult.entries;
    errors = readResult.errors;
    expectedCount = readResult.expectedCount ?? parameters.length;
    errors.forEach(onMessage);
    entries.forEach((entry) => onMessage(`${entry.parameter.name} = ${formatLogValue(entry)}`));
  } catch (error) {
    operationError = error;
  } finally {
    try {
      await service.close();
    } catch (error) {
      if (!operationError) operationError = error;
      else onMessage(`Failed to restore the configuration session: ${error}`);
    }
  }

  if (operationError) throw operationError;
  if (entries.length === 0) {
    throw new Error('Device returned no exportable configuration parameters. No file was created.');
  }

  const exportedCount = entries.length;
  const omittedCount = Math.max(expectedCount - exportedCount, 0);
  return {
    contents: serializeConfiguration(entries),
    exportedCount,
    expectedCount,
    omittedCount,
    issues: errors,
    complete: omittedCount === 0 && errors.length === 0,
  };
}

/** @param {import('./configuration-types.js').ConfigurationExportResult} result */
export function formatExportStatus(result) {
  if (result.complete) {
    return `Configuration exported successfully (${result.exportedCount} ${pluralizeParameter(result.exportedCount)}).`;
  }

  const issueText = result.issues.length
    ? ` ${result.issues.length} read or parsing ${result.issues.length === 1 ? 'issue was' : 'issues were'} reported.`
    : '';
  return `WARNING: Partial configuration exported: ${result.exportedCount} of ${result.expectedCount} expected parameters. The remaining ${result.omittedCount} may not be supported by this device.${issueText}`;
}

function pluralizeParameter(count) {
  return count === 1 ? 'parameter' : 'parameters';
}

/** @param {import('./configuration-types.js').ConfigurationEntry} entry */
function formatLogValue({ parameter, value }) {
  if (parameter.type === 'string') return `"${value}"`;
  if (parameter.type === 'array') {
    return `"{${/** @type {number[]} */ (value).map((byte) => byte.toString(16).padStart(2, '0')).join(',')}}"`;
  }
  return String(value);
}
