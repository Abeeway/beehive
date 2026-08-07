# beehive

Abeeway Bluetooth and Serial debug tool.

## Build

```bash
git clone https://github.com/norbertherbert/beehive.git
cd beehive
npm install
npm run build
```

## Develop locally

`npm run dev`

## Quality checks

```bash
npm run check
```

Individual commands are available as `npm run typecheck`, `npm run lint`,
`npm test`, `npm run format:check`, and `npm run build`.

Type checking is intentionally incremental: the protocol schema and pure decoder
modules are checked first while the browser-global application state is migrated.

## Configuration architecture

Configuration import and export use a shared capability interface. Bluetooth GATT
details are isolated in `BluetoothConfigurationService`; Serial CLI details are
isolated in `SerialConfigurationService`. Parsing, serialization, and import/export
workflows in `src/configuration/` are transport-independent and unit tested with a
fake service.
