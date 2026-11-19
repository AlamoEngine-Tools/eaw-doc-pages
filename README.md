# Empire at War modding documentation

Documentation for modding Star Wars: Empire at War and Star Wars: Empire at War: Forces of
Corruption, published at <https://aet-sweaw-modding.readthedocs.io>. An Astro and Starlight site:
the hand-written pages (tools, Lua concepts, story events and rewards, the editor set-up guide)
live under `src/content/docs/`; the XML tag, type, enum, set and kind pages, the Lua function,
class and library pages and the editor diagnostics pages are generated from the
[eaw-schema](https://github.com/AlamoEngine-Tools/eaw-schema) release and the diagnostics
catalogue named in `sources.json`.

## Commands

Node 24 or later.

| Command | Action |
|---|---|
| `npm install` | Install the dependencies |
| `npm run dev` | Local server with live reload at `http://localhost:4321` |
| `npm run build` | Static site in `dist/`; the schema release is fetched once and cached in `.cache/` |
| `npm run check` | `astro check` (types, content), the Vitest suite and `scripts/check-dist.mjs` (dead links, required routes in `dist/`); needs a prior build, so run `npm run build && npm run check` |

## Sources

`sources.json` pins the inputs: `schema` names the eaw-schema repository and release tag,
`diagnostics` the SARIF catalogue of the editor's rules. A workflow bumps the schema tag when a
new eaw-schema release appears and opens a pull request (`.github/workflows/bump-sources.yml`).
The diagnostics catalogue, `data/diagnostics.sarif.json`, is written by a throwaway bridge script
in `tools/diagnostics-bridge/` from a checkout of the language server repository, until the
server publishes the catalogue with its releases.

## URL scheme

- `/xml/`: overview; `/xml/types/<TypeName>/`, `/xml/tags/<Tag_Name>/`, `/xml/enums/<Name>/`,
  `/xml/sets/<Name>/`, `/xml/kinds/<Kind>/`, `/xml/files/`, `/xml/story-events-and-rewards/`.
- `/lua/`: overview; `/lua/functions/<Name>/`, `/lua/classes/<Class>/`,
  `/lua/libraries/<PGLibrary>/`, `/lua/entry-points/`, and the concept pages
  `/lua/script-lifecycle/`, `/lua/script-categories/`, `/lua/tips/`, `/lua/known-issues/`.
- `/editor/`: set-up guide; `/editor/diagnostics/` and `/editor/diagnostics/<id>/`.
- `/tools/...`: the tool pages.

Schema names keep their casing in the URL; tag pages use the spelling most owning types use. The
old MkDocs URLs under `/techdoc/` redirect to their new pages (`src/redirects.ts`).

## Contributing

Edit or add pages under `src/content/docs/` and open a pull request. Tag, type and Lua reference
text comes from the schema; change it in the eaw-schema repository instead. A hand-written page
opts into comments with `comments: true` in its front matter.
