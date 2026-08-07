import * as abw from './abw.js';
import { log, onForgetBluetoothDeviceButtonClick } from './ble-connection-mgmt.js';

export async function onBleRemoveBondButtonClick() {
  if (!confirm('Please confirm that you want to remove BLE Bond!')) return;

  loader_div.style.display = 'block';
  try {
    log(`Removing bond of device ${gblDevEUIHex}...`);

    const chr_custom_simple_cmd = abw.services.abeeway_primary.chars.custom_simple_cmd.obj;
    await chr_custom_simple_cmd.writeValueWithoutResponse(Uint8Array.of(abw.WR_CLEAR_BOND));

    log(`> The bond of device ${gblDevEUIHex} has been removed.`);
    await onForgetBluetoothDeviceButtonClick();
    log(`> PLEASE DON'T FORGET TO REMOVE THE DEVICE FROM YOUR OPERATING SYSTEM MANUALLY!`);
  } catch (error) {
    log(`Argh! ${error}`);
  } finally {
    loader_div.style.display = 'none';
  }
}
