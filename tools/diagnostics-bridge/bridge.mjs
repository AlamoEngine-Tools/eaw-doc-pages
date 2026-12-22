// Throwaway bridge: generates the diagnostics SARIF catalogue from the server's C# source until
// the server ships its own export (`validate --list-rules`, planned for 0.7). See README.md.
//
// Usage: node tools/diagnostics-bridge/bridge.mjs <path-to-lsp-checkout> <out-file> [--sources <sources.json>]
import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HELP_BASE = 'https://aet-sweaw-modding.readthedocs.io/eaw-edit/diagnostics/';
const INFORMATION_URI = 'https://github.com/AlamoEngine-Tools/pg-starwarsgame-lsp';

export const formatId = (group, number) =>
  `aetswg-${String(group).padStart(3, '0')}-${String(number).padStart(4, '0')}`;

const unique = (list) => [...new Set(list)];

// ---------------------------------------------------------------------------------------------
// Doc comments

const ENTITIES = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&amp;': '&' };

/** XML doc markup to plain text; `<para>` becomes a paragraph break. Returns paragraphs joined by a blank line. */
function plainText(markup) {
  const text = markup
    .replace(/<c>([\s\S]*?)<\/c>/g, '`$1`')
    .replace(/<(?:see|seealso)\s+cref="([^"]*)"\s*\/>/g, (_, c) => c.replace(/^[A-Z]:/, ''))
    .replace(/<(?:see|paramref|typeparamref)\s+(?:langword|name)="([^"]*)"\s*\/>/g, '$1')
    .replace(/<\/?para>/g, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:lt|gt|quot|apos|amp);/g, (e) => ENTITIES[e]);
  return text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');
}

function docSection(doc, tag) {
  const m = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(doc);
  return m ? plainText(m[1]) : '';
}

/** The `///` lines directly above a declaration, markers removed. */
function docBlock(lines) {
  return lines.map((l) => l.replace(/^\s*\/\/\/ ?/, '')).join('\n');
}

export function parseDiagnosticIds(source) {
  const out = [];
  let doc = [];
  const lines = source.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (/^\s*\/\/\//.test(line)) {
      doc.push(line);
      continue;
    }
    // attributes (possibly wrapped) sit between the doc block and the declaration
    if (/^\s*\[/.test(line)) {
      let depth = 0;
      for (;;) {
        for (const ch of line) depth += ch === '[' ? 1 : ch === ']' ? -1 : 0;
        if (depth <= 0 || i + 1 >= lines.length) break;
        line = lines[++i];
      }
      continue;
    }
    // a declaration may wrap onto following lines (`... DiagnosticId Name =` / `new(...);`)
    if (/public static readonly DiagnosticId\b/.test(line)) {
      while (!line.includes(';') && i + 1 < lines.length) line += ` ${lines[++i].trim()}`;
    }
    const m = /public static readonly DiagnosticId (\w+)\s*=\s*new\(\s*DiagnosticGroup\.(\w+),\s*(\d+)\s*\);/.exec(line);
    if (m) {
      const block = docBlock(doc);
      const summary = docSection(block, 'summary');
      out.push({
        name: m[1],
        group: m[2],
        number: Number(m[3]),
        summary,
        remarks: docSection(block, 'remarks'),
        retired: /^(?:No longer raised|RETIRED\b)/.test(summary),
      });
    }
    doc = []; // a blank line, a section marker or any code ends the block
  }
  return out;
}

export function parseGroups(source) {
  const groups = {};
  for (const m of source.matchAll(/^\s*(\w+)\s*=\s*(\d+)\s*,?/gm)) groups[m[1]] = Number(m[2]);
  return groups;
}

export function groupNumber(groups, name) {
  const n = groups[name];
  if (n === undefined) throw new Error(`unknown DiagnosticGroup ${name}`);
  return n;
}

// ---------------------------------------------------------------------------------------------
// Handlers and cross-tag rules

export function parseHandler(source) {
  const out = {};
  const id = /\bDefaultId\s*=>\s*DiagnosticIds\.(\w+)/.exec(source);
  const validation = /\bValidationId\s*=>\s*"([^"]+)"/.exec(source);
  const fact = /<(\w+Fact)>/.exec(source);
  if (id) out.defaultId = id[1];
  if (validation) out.validationId = validation[1];
  if (fact) out.factType = fact[1];
  return out;
}

/** The source cut into one chunk per class declaration (a handler file may hold several handlers). */
export function splitClasses(source) {
  const starts = [...source.matchAll(CLASS_DECL)].map((m) => m.index);
  return starts.map((at, i) => source.slice(at, starts[i + 1] ?? source.length));
}

const CLASS_DECL = /^[ \t]*(?:(?:public|internal|protected|private|sealed|abstract|static|partial)\s+)*class\s+(\w+)(?:\s*:\s*(\w+))?/gm;

/**
 * Rule classes of one cross-tag file. A class carries its own tags (`FirstTag`, `SecondTag`,
 * `RangeTag`, any `...Tag` string constant or property), its `ElementNames`/`ElementName`, the
 * `DiagnosticIds.X` it names and the `new XFact(` it raises. A base class in the same file passes
 * all of that on; a derived class's own value for the same property replaces the base's.
 */
export function parseCrossTagRule(source) {
  const decls = [...source.matchAll(CLASS_DECL)].map((m) => ({
    className: m[1],
    base: m[2],
    abstract: /\babstract\s+(?:\w+\s+)*class\b/.test(m[0]),
    start: m.index,
  }));
  decls.forEach((d, i) => (d.body = source.slice(d.start, decls[i + 1]?.start ?? source.length)));
  const byName = new Map(decls.map((d) => [d.className, d]));

  const own = (d) => {
    const tags = new Map();
    for (const m of d.body.matchAll(/\b(\w*Tag)\s*(?:=>|=)\s*"([^"]+)"/g)) tags.set(m[1], m[2]);
    let elements = [];
    const list = /\bElementNames\s*=>\s*(?:new\s*\[\]\s*)?\[([\s\S]*?)\]/.exec(d.body);
    if (list) elements = [...list[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    const single = /\bElementName\s*(?:=>|=)\s*"([^"]+)"/.exec(d.body);
    if (single) elements.push(single[1]);
    return {
      tags,
      elements,
      ids: [...d.body.matchAll(/\bDiagnosticIds\.(\w+)/g)].map((m) => m[1]),
      facts: [...d.body.matchAll(/\bnew\s+(\w+Fact)\s*\(/g)].map((m) => m[1]),
    };
  };

  const resolve = (d, seen = new Set()) => {
    const mine = own(d);
    const parent = d.base && !seen.has(d.base) ? byName.get(d.base) : undefined;
    if (!parent) return mine;
    const inherited = resolve(parent, new Set([...seen, d.className]));
    return {
      tags: new Map([...inherited.tags, ...mine.tags]),
      elements: mine.elements.length ? mine.elements : inherited.elements,
      ids: unique([...inherited.ids, ...mine.ids]),
      facts: unique([...inherited.facts, ...mine.facts]),
    };
  };

  return {
    ruleClasses: decls.map((d) => {
      const r = resolve(d);
      return {
        className: d.className,
        abstract: d.abstract,
        tags: unique([...r.tags.values()]),
        elements: unique(r.elements),
        ids: r.ids,
        facts: r.facts,
      };
    }),
  };
}

// ---------------------------------------------------------------------------------------------
// Catalogue

function firstSentence(summary) {
  const paragraph = summary.split('\n\n')[0];
  const m = /^[\s\S]*?[.!?](?=\s|$)/.exec(paragraph);
  return (m ? m[0] : paragraph).trim();
}

/** Joins the parsed sources into SARIF rules, sorted by group then number. `warnings` lists what did not bind. */
export function buildRules({ idsSource, groupSource, handlerSources, crossTagSources }) {
  const warnings = [];
  const groups = parseGroups(groupSource);
  const ids = parseDiagnosticIds(idsSource);
  const handlers = handlerSources.flatMap(splitClasses).map(parseHandler);

  const rules = new Map();
  for (const d of ids) {
    const num = groupNumber(groups, d.group);
    const id = formatId(num, d.number);
    if ([...rules.values()].some((r) => r.id === id)) warnings.push(`duplicate id ${id} (${d.name})`);
    const rule = { id, name: d.name };
    if (d.summary) rule.shortDescription = { text: firstSentence(d.summary) };
    const full = [d.summary, d.remarks].filter(Boolean).join('\n\n');
    if (full) rule.fullDescription = { text: full };
    rule.helpUri = `${HELP_BASE}${id}/`;
    rule.properties = { group: d.group };
    if (d.retired) rule.properties.retired = true;
    rule._sort = [num, d.number];
    rules.set(d.name, rule);
  }

  const factOwner = new Map();
  for (const h of handlers) {
    if (!h.defaultId) {
      if (h.validationId) warnings.push(`handler with validationId ${h.validationId} has no DefaultId`);
      continue;
    }
    const rule = rules.get(h.defaultId);
    if (!rule) {
      warnings.push(`handler names unknown id DiagnosticIds.${h.defaultId}`);
      continue;
    }
    if (h.validationId) {
      const have = rule.properties.validationId;
      if (have && have !== h.validationId) warnings.push(`${h.defaultId}: validationId ${have} and ${h.validationId}; keeping the first`);
      else rule.properties.validationId = h.validationId;
    }
    if (h.factType && !factOwner.has(h.factType)) factOwner.set(h.factType, h.defaultId);
  }

  const bind = (name, tags, elements) => {
    const p = rules.get(name).properties;
    if (tags.length) p.tags = unique([...(p.tags ?? []), ...tags]);
    if (elements.length) p.elements = unique([...(p.elements ?? []), ...elements]);
  };
  // one parse over all files: a base class often lives in a file of its own (class names are unique)
  for (const c of parseCrossTagRule(crossTagSources.join('\n')).ruleClasses) {
    if (c.abstract || (!c.tags.length && !c.elements.length)) continue;
    let targets = c.ids.filter((n) => rules.has(n));
    if (!targets.length) targets = unique(c.facts.map((f) => factOwner.get(f)).filter(Boolean));
    if (!targets.length) {
      warnings.push(`cross-tag class ${c.className} names no known diagnostic id; its tags and elements are not attached to any rule`);
      continue;
    }
    for (const t of targets) bind(t, c.tags, c.elements);
  }

  const sorted = [...rules.values()].sort((a, b) => a._sort[0] - b._sort[0] || a._sort[1] - b._sort[1]);
  for (const r of sorted) {
    delete r._sort;
    // stable key order: group, validationId, tags, elements, retired
    const p = r.properties;
    r.properties = {
      group: p.group,
      ...(p.validationId && { validationId: p.validationId }),
      ...(p.tags && { tags: p.tags }),
      ...(p.elements && { elements: p.elements }),
      ...(p.retired && { retired: true }),
    };
  }
  return { rules: sorted, warnings };
}

export function buildCatalogue(rules, version) {
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: { driver: { name: 'aetswg', version, informationUri: INFORMATION_URI, rules } },
        results: [],
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------------
// Checkout access (no git subprocess)

/** Short commit of a checkout, read from `.git/HEAD` and its ref; `unknown` when that fails. */
export async function readCommit(checkout) {
  try {
    let gitDir = join(checkout, '.git');
    const dotGit = (await readFile(gitDir, 'utf8').catch(() => null)) ?? null;
    if (dotGit !== null) gitDir = resolve(checkout, /^gitdir:\s*(.+)$/m.exec(dotGit)[1].trim()); // worktree
    const head = (await readFile(join(gitDir, 'HEAD'), 'utf8')).trim();
    const ref = /^ref:\s*(.+)$/.exec(head);
    if (!ref) return /^[0-9a-f]{40}$/.test(head) ? head.slice(0, 7) : 'unknown';
    const commonDir = existsSync(join(gitDir, 'commondir'))
      ? resolve(gitDir, (await readFile(join(gitDir, 'commondir'), 'utf8')).trim())
      : gitDir;
    for (const dir of unique([gitDir, commonDir])) {
      const loose = await readFile(join(dir, ref[1]), 'utf8').catch(() => null);
      if (loose && /^[0-9a-f]{40}/.test(loose.trim())) return loose.trim().slice(0, 7);
      const packed = await readFile(join(dir, 'packed-refs'), 'utf8').catch(() => null);
      const hit = packed?.split(/\r?\n/).find((l) => l.endsWith(` ${ref[1]}`));
      if (hit) return hit.slice(0, 7);
    }
  } catch {
    // fall through
  }
  return 'unknown';
}

async function csFiles(dir) {
  const names = (await readdir(dir)).filter((n) => n.endsWith('.cs')).sort();
  return Promise.all(names.map((n) => readFile(join(dir, n), 'utf8')));
}

export async function main(argv) {
  const args = argv.slice();
  let sourcesFile = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'sources.json');
  const flag = args.indexOf('--sources');
  if (flag >= 0) sourcesFile = resolve(args.splice(flag, 2)[1]);
  const [checkout, out] = args;
  if (!checkout || !out) {
    console.error('usage: node bridge.mjs <path-to-lsp-checkout> <out-file> [--sources <sources.json>]');
    return 2;
  }

  const xml = join(checkout, 'PG.StarWarsGame.LSP.Xml', 'Validation');
  const diag = join(checkout, 'PG.StarWarsGame.LSP.Core', 'Diagnostics');
  const { rules, warnings } = buildRules({
    idsSource: await readFile(join(diag, 'DiagnosticIds.cs'), 'utf8'),
    groupSource: await readFile(join(diag, 'DiagnosticGroup.cs'), 'utf8'),
    handlerSources: await csFiles(join(xml, 'Handlers')),
    crossTagSources: await csFiles(join(xml, 'CrossTagRules')),
  });
  const commit = await readCommit(checkout);
  await writeFile(out, `${JSON.stringify(buildCatalogue(rules, commit), null, 2)}\n`);

  const count = (f) => rules.filter(f).length;
  console.log(`${rules.length} rules from ${commit} written to ${out}`);
  console.log(`  retired: ${count((r) => r.properties.retired)}`);
  console.log(`  with validationId: ${count((r) => r.properties.validationId)}`);
  console.log(`  with tags: ${count((r) => r.properties.tags)}; with elements: ${count((r) => r.properties.elements)}`);
  console.log(`  with description: ${count((r) => r.fullDescription)}`);
  for (const w of warnings) console.warn(`warning: ${w}`);

  if (existsSync(sourcesFile)) {
    const sources = JSON.parse(await readFile(sourcesFile, 'utf8'));
    sources.diagnostics = { ...sources.diagnostics, generatedFrom: commit };
    await writeFile(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`);
    console.log(`updated generatedFrom in ${sourcesFile}`);
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
