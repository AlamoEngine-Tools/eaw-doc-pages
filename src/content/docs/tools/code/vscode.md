---
title: "VS Code"
description: "Visual Studio Code with Empire at War Edit, the extension for the game's XML and Lua files, and the general extensions it replaces."
---

Visual Studio Code is the source-code editor by Microsoft for Windows, Linux and macOS that
Empire at War Edit runs in. Download: [code.visualstudio.com](https://code.visualstudio.com).

## Installation

1. Download VS Code from [code.visualstudio.com](https://code.visualstudio.com/download) and run
   the installer. The VS Code version and the Windows version that Empire at War Edit needs are
   in its [requirements](/eaw-edit/#requirements).
2. Install Empire at War Edit, as [EaWEdit installation](/eaw-edit/#installation) describes: from the
   Marketplace in the Extensions view, or from a `.vsix` on the Releases page.
3. Check that it works: open a mod folder. The extension offers a `.pgproj` project file, or
   starts its language server for the folder's project file.

## Telemetry

VS Code sends telemetry by default. Off with this line in `settings.json`:

```json
"telemetry.telemetryLevel": "off"
```

The older `"telemetry.enableTelemetry": false` is deprecated and replaced by `telemetry.telemetryLevel`.

[VSCodium](https://vscodium.com/) is a community build of VS Code with telemetry off; not every extension supports it.

## Empire at War Edit

Empire at War Edit, by Alamo Engine Tools, is the extension and language server built for the
files of Empire at War and Forces of Corruption: XML and Lua completion, hover, diagnostics,
navigation and rename, story mode, the localisation editor, model preview and the Lua debugger.

- Marketplace: [`AlamoEngineTools.aet-eaw-edit`](https://marketplace.visualstudio.com/items?itemName=AlamoEngineTools.aet-eaw-edit)
- Manual: [Empire at War Edit](/eaw-edit/), with the requirements, the setup and every feature

## Other extensions

General XML and Lua extensions that Empire at War Edit replaces, and the one that stays optional:

- [XML Language Support by Red Hat](https://marketplace.visualstudio.com/items?itemName=redhat.vscode-xml):
  validates against XSD and DTD, as standard XML, and reports the game's XML as broken where the
  game reads it. The difference: [XML structure](/eaw-edit/xml/#xml-structure).
- [Lua by sumneko](https://marketplace.visualstudio.com/items?itemName=sumneko.lua) and
  [eaw-emmyluadoc](https://github.com/AlamoEngine-Tools/eaw-emmyluadoc): superseded by the
  [Lua analyzer](/eaw-edit/lua/#lua-analyzer) bundled with the extension and the engine stubs from
  the [schema repository](https://github.com/AlamoEngine-Tools/eaw-schema).
- Lua formatter, optional: [vscode-lua-format](https://marketplace.visualstudio.com/items?itemName=Koihik.vscode-lua-format).
