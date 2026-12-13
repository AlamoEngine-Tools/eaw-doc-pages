# Empire at War Modding Documentation

Documentation for modding Star Wars: Empire at War and Star Wars: Empire at War: Forces of
Corruption, published at <https://aet-sweaw-modding.readthedocs.io>. An Astro and Starlight site.

- Hand-written pages, under `src/content/docs/`: the tools, the Lua concepts, the XML and story
  mode guides, and the Empire at War Edit manual.
- Generated from the [eaw-schema](https://github.com/AlamoEngine-Tools/eaw-schema) release: the
  XML tag, type, enum, and kind pages, the story event and reward pages, and the Lua
  function, class, and library pages.
- Generated from the [language server](https://github.com/AlamoEngine-Tools/pg-starwarsgame-lsp):
  the EaWEdit diagnostics pages, from its diagnostics catalogue, and the commands, settings, and
  What's New pages, from the extension's manifest and changelog.

`sources.json` names the release or commit each generated page comes from.

## Commands

Node 24 or later.

| Command | Action |
|---|---|
| `npm install` | Install the dependencies |
| `npm run dev` | Local server with live reload at `http://localhost:4321` |
| `npm run build` | Static site in `dist/`; the schema release is fetched once and cached in `.cache/` |
| `npm run lint:prose` | Vale over `src/content/docs` |
| `npm run check` | `astro check` (types, content), the Vitest suite and `scripts/check-dist.mjs` (dead links, required routes in `dist/`); needs a prior build, so run `npm run build && npm run check` |

## Prose lint

Prose follows the Microsoft Writing Style Guide, enforced by [Vale](https://vale.sh) (`.vale.ini`,
the Microsoft package in `styles/Microsoft/`, the house style and vocabulary in `styles/AET/` and
`styles/config/`). Install Vale with `winget install errata-ai.Vale` (Windows) or
`brew install vale` (macOS), then run `npm run lint:prose`. CI runs the same check.

## Sources

`sources.json` pins the inputs:

- `schema`: the eaw-schema repository and release tag. Before a release is tagged, `tag` may hold
  a full commit id instead; pages show its first seven characters. The site reads schema 3.x.
- `diagnostics`: the SARIF catalogue of EaWEdit's rules, and the language server commit it was
  generated from.
- `extension`: the language server release tag and the extension's folder in that repository.
  The build reads `package.json`, `package.nls.json`, `CHANGELOG.md`, and the `.pgproj` schema
  from it.

A workflow bumps the schema tag when a
new eaw-schema release appears and opens a pull request (`.github/workflows/bump-sources.yml`).
The diagnostics catalogue, `data/diagnostics.sarif.json`, is written by a throwaway bridge script
in `tools/diagnostics-bridge/` from a checkout of the language server repository, until the
server publishes the catalogue with its releases.

`data/story-types.json` holds the families of the story events and rewards, until the schema carries
them. `tools/story-types/snapshot.mjs` writes it from the maintainers' review
page; don't edit it by hand.

## Following schema releases

The `schema.tag` pin in `sources.json` is the only schema version the build reads.
`.github/workflows/bump-sources.yml` moves it to the newest eaw-schema release: it runs when the
schema repository dispatches `schema-released`, daily at 04:17 UTC as a fallback, and on demand
(optionally with a tag). If the tag changed, it builds and checks the site and opens a pull
request on `chore/bump-schema` titled `chore: eaw-schema <tag>`, with the release notes as its
body; if the pin is current it ends without a pull request.

To bump by hand:

```
node scripts/bump-sources.mjs --repo AlamoEngine-Tools/eaw-schema --tag vX.Y.Z
npm run build && npm run check
```

## URL scheme

- `/xml/`: overview; `/xml/types/<TypeName>/`, `/xml/tags/<Tag_Name>/`, `/xml/enums/<Name>/`,
  `/xml/kinds/<Kind>/`, `/xml/files/`.
- `/story/`: the story mode guide, and its reference: `/story/events/`, `/story/events/<NAME>/`,
  `/story/rewards/`, `/story/rewards/<NAME>/`, `/story/names/`.
- `/lua/`: overview; `/lua/functions/<Name>/`, `/lua/classes/<Class>/`,
  `/lua/libraries/<PGLibrary>/`, `/lua/entry-points/`, and the concept pages
  `/lua/script-lifecycle/`, `/lua/script-categories/`, `/lua/tips/`, `/lua/known-issues/`.
- `/eaw-edit/`: the Empire at War Edit manual, with `/eaw-edit/tutorials/`, `/eaw-edit/commands/`,
  `/eaw-edit/settings/`, `/eaw-edit/whats-new/`, `/eaw-edit/diagnostics/`, and
  `/eaw-edit/diagnostics/<id>/`.
- `/tools/...`: the tool pages.

Schema names keep their casing in the URL; tag pages use the spelling most owning types use. The
old MkDocs URLs under `/techdoc/`, and the set pages of schema 2.x under `/xml/sets/`, redirect to
their new pages (`src/redirects.ts`).

## Contributing

Edit or add pages under `src/content/docs/` and open a pull request. Tag, type and Lua reference
text comes from the schema; change it in the eaw-schema repository instead. Every hand-written
page ends in a comment thread (GitHub Discussions through Giscus); `comments: false` in its front
matter turns it off. Generated pages carry none: their text is fixed upstream.
