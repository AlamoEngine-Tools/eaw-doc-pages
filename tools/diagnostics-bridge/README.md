# Diagnostics bridge (throwaway)

Generates `data/diagnostics.sarif.json`, the SARIF 2.1.0 catalogue behind the diagnostic pages,
from the C# source of the "Empire at War Edit" language server. It exists only until the server
ships its own export (`validate --list-rules`, planned for 0.7.0); then this directory is deleted
and `data/diagnostics.sarif.json` is replaced by the server's output, with no change to the site.

## What it reads

From a checkout of `pg-starwarsgame-lsp` (read only, no `git` subprocess):

- `PG.StarWarsGame.LSP.Core/Diagnostics/DiagnosticIds.cs`: every
  `public static readonly DiagnosticId Name = new(DiagnosticGroup.G, n);` with the `///` block above
  it (summary, remarks). A summary starting `No longer raised` or `RETIRED` marks the id retired.
- `PG.StarWarsGame.LSP.Core/Diagnostics/DiagnosticGroup.cs`: group name to number.
- `PG.StarWarsGame.LSP.Xml/Validation/Handlers/*.cs`: `DefaultId => DiagnosticIds.X` and
  `ValidationId => "..."` give `properties.validationId`; the handler's fact type
  (`XmlDiagnosticsHandler<TFact>`) ties a fact to its id.
- `PG.StarWarsGame.LSP.Xml/Validation/CrossTagRules/*.cs`: per rule class the `*Tag` string members
  (`FirstTag`, `SecondTag`, `RangeTag`, ...) and `ElementNames` / `ElementName`, inherited from a
  base class by name (the base may live in another file). A class reaches its rule through a
  `DiagnosticIds.X` it names, else through the fact it raises (`new XFact(`) and the handler of that
  fact. Concrete classes that reach no id are printed as warnings.
- The commit is read from `<checkout>/.git/HEAD` and its ref (or `packed-refs`); `unknown` if that
  fails.

Severity is never emitted (`defaultConfiguration` is omitted). Rules without a doc comment carry no
description: nothing is invented.

## Run

```sh
node tools/diagnostics-bridge/bridge.mjs <path-to-lsp-checkout> data/diagnostics.sarif.json
```

It prints the rule count, how many are retired, carry a `validationId`, tags or elements, and the
warnings, and writes the short commit to `tool.driver.version` and to `diagnostics.generatedFrom` in
`sources.json` (override the file with `--sources <path>`). Commit both files.

Validate against the SARIF schema (not committed):

```sh
curl -o .cache/sarif-2.1.0.json https://json.schemastore.org/sarif-2.1.0.json
npx --yes ajv-cli@5 validate --spec=draft7 --strict=false -s .cache/sarif-2.1.0.json -d data/diagnostics.sarif.json
```

Tests: `npx vitest run test/bridge.test.ts` (fixture in `test/fixtures/lsp-mini/`).

## Removal

When the server publishes the catalogue, remove the bridge and everything that exists only for it:

- `tools/diagnostics-bridge/` (this directory).
- `test/bridge.test.ts` and its fixture `test/fixtures/lsp-mini/`.
- The `test/fixtures/lsp-mini/** -text` line in `.gitattributes`.
- `data/diagnostics.sarif.json`, the bridge's output, and its `data/diagnostics.sarif.json -text`
  line in `.gitattributes`; `diagnostics.file` in `sources.json` then names the server's catalogue.
- `diagnostics.generatedFrom` and `diagnostics.repository` in `sources.json`, with their handling
  (`Sources.diagnostics`, `diagnosticsSourceUrl` in `src/model/site-model.ts`, its use on
  `src/pages/eaw-edit/diagnostics/[id].astro` and the test in `test/site-model.test.ts`), when the
  catalogue's own URL replaces the file as the diagnostic pages' source link.
