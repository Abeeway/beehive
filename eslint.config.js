import js from '@eslint/js';
import globals from 'globals';

const applicationGlobals = Object.fromEntries(
  [
    'bluetooth_services_div',
    'command_input',
    'connect_bluetooth_device_button',
    'connection_status_span',
    'device_name_span',
    'disconnect_bluetooth_device_button',
    'export_config_button',
    'firmware_update_button',
    'forget_bluetooth_device_button',
    'gblBeequeenTab',
    'gblConfig',
    'gblDevEUIHex',
    'gblDevice',
    'gblIsAT2',
    'get_bluetooth_device_info_button',
    'import_config_button',
    'loader_div',
    'log_div',
    'mcu_fw_upgrade_button',
    'ble_fw_upgrade_button',
    'refresh_connection_status_button',
    'remove_bond_button',
    'request_bluetooth_device_button',
    'save_config_button',
    'select_fw_type_modal',
    'start_cli_button',
    'stop_cli_button',
    'tilt_angles_div',
    'tilt_angles_img',
    'tilt_monitoring_button',
    'tilt_monitoring_modal',
    'usb_connect_device_button',
    'usb_disconnect_device_button',
    'usb_export_config_button',
    'usb_import_config_button',
    'usb_services_div',
    'usb_start_cli_button',
  ].map((name) => [name, 'writable']),
);

export default [
  { ignores: ['dist/**', 'node_modules/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node, ...applicationGlobals },
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-constant-binary-expression': 'error',
      'no-case-declarations': 'warn',
      'no-empty': 'warn',
      'no-self-assign': 'warn',
    },
  },
];
