import * as abw from './abw.js';
import { importConfiguration } from './configuration/configuration-workflows.js';
import { selectConfigurationFile, setConfigurationBusy } from './configuration/configuration-ui.js';
import { SerialConfigurationService } from './configuration/serial-configuration-service.js';
import { log } from './ble-connection-mgmt.js';
import { executeCmdGetResponse, makeSureLoggedIn } from './usb-cli.js';

export async function onUsbImportConfigButtonClick() {
  setConfigurationBusy(true);
  try {
    await makeSureLoggedIn();
    const contents = await selectConfigurationFile();
    const service = new SerialConfigurationService({
      executeCommand: executeCmdGetResponse,
      isAT2: gblIsAT2,
      onMessage: log,
    });

    const result = await importConfiguration(service, contents, {
      parameters: gblIsAT2 ? abw.PARAMS : abw.PARAMS_AT3,
      isAT2: gblIsAT2,
      onMessage: log,
    });
    logImportResult(result);
  } catch (error) {
    log(`Argh! ${error}`);
  } finally {
    setConfigurationBusy(false);
  }
}

function logImportResult(result) {
  if (result.success) {
    log(`> The selected Configuration has been imported (${result.imported} parameters).`);
    return;
  }
  log(
    `> Configuration import incomplete: ${result.imported} accepted, ${result.rejected} rejected; settings ${result.saved ? 'saved' : 'not saved'}.`,
  );
}
