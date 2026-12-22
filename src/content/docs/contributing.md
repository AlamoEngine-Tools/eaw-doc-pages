---
title: "Contributing"
description: "How to edit these pages, where the generated content comes from, and how to run the site locally."
---

## Page Sources

- Hand-written pages (tools, story mode, XML and Lua concepts, the Empire at War Edit manual): edit or add a Markdown file
  under `src/content/docs/` in the
  [documentation repository](https://github.com/AlamoEngine-Tools/eaw-doc-pages), and open a pull
  request. Each such page carries an edit link in its footer that opens its source file.
- XML tag, type, enum, story event, and story reward pages, and the Lua reference and library pages: generated. Edit
  the YAML and the stubs in the [schema repository](https://github.com/AlamoEngine-Tools/eaw-schema).
  Each generated page links to its source.
- Diagnostics text, and the EaWEdit commands, settings, and What's New pages: edit them in the
  [language server repository](https://github.com/AlamoEngine-Tools/pg-starwarsgame-lsp), which
  holds the extension's manifest and changelog.

## Project

Alamo Engine Tools and contributors maintain this site under the MIT licence. The
[GitHub organisation](https://github.com/AlamoEngine-Tools) holds the related repositories:

| Repository | Holds |
| --- | --- |
| [eaw-doc-pages](https://github.com/AlamoEngine-Tools/eaw-doc-pages) | This site: the hand-written pages and the site's code |
| [eaw-schema](https://github.com/AlamoEngine-Tools/eaw-schema) | The XML schema and the Lua stubs the reference pages are generated from |
| [pg-starwarsgame-lsp](https://github.com/AlamoEngine-Tools/pg-starwarsgame-lsp) | The language server and its diagnostics catalogue |
| [eaw-emmyluadoc](https://github.com/AlamoEngine-Tools/eaw-emmyluadoc) | EmmyLua annotations for the engine's Lua functions and types, superseded by the stubs in eaw-schema |
| [ModVerify](https://github.com/AlamoEngine-Tools/ModVerify) | A command-line tool that checks a mod's XML and other game files for common errors |

## Local Preview

You need Node 24 or later:

```sh
npm install
npm run dev
```

Before you open a pull request, run:

```sh
npm run build && npm run check
```

`npm run check` type-checks the site, runs the tests, and inspects the built `dist/` for dead
links, missing pages, and leaked template strings.

[Vale](https://vale.sh) checks the prose against the Microsoft Writing Style Guide and the house
style in `styles/AET/`. Install it with `winget install errata-ai.Vale` (Windows) or
`brew install vale` (macOS), then run:

```sh
npm run lint:prose
```

## Generated Content

- `sources.json` pins the schema release by tag (`schema.tag`), or by a full commit id before the
  release is tagged. The build downloads that version of the schema repository and caches it.
- The diagnostics catalogue is a SARIF file, `data/diagnostics.sarif.json`, generated from the
  language server at the commit named in `sources.json` (`diagnostics.generatedFrom`).
- The commands, settings, and What's New pages come from the extension release named in
  `sources.json` (`extension.tag`). The build downloads the extension's manifest, its strings, and
  its changelog from that tag.
- The display names of the story events and rewards come from the schema. Their families come from
  `data/story-types.json`, a snapshot of the maintainers' review, until the schema carries them.
- A name in the sources that leads to no page is listed on
  [Unresolved references](/xml/unresolved-references/), with its file and line.
- To bring a change in any of these sources to the site, bump its entry in `sources.json`.

## Text Rules

- Labels and headings are nominal: a noun phrase, no sentence.
- ASCII only in the source text.
- Every UI string is a `site.` key in `src/content/i18n/en.json`, read through `t()`. Don't write
  a label into a component.
