// One-off: moves the hand-written MkDocs pages under docs/ to src/content/docs/ (Task 11).
// Run once with `node scripts/migrate-md.mjs`; deleted afterwards.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';
import { parse } from 'yaml';

const root = join(import.meta.dirname, '..');
const src = join(root, 'docs');
const out = join(root, 'src', 'content', 'docs');

/** Old page (relative to docs/) -> new file, title, description and heading renames. */
const pages = [
  {
    from: 'index.md',
    to: 'index.mdx',
    title: 'Empire at War modding documentation',
    description:
      'Community-maintained documentation for Star Wars - Empire at War and Forces of Corruption: tools, Lua scripting, XML data and engine quirks.',
    rename: { Contributing: 'Contributions' },
  },
  {
    from: 'tools/index.md',
    to: 'tools/index.mdx',
    title: 'Modding tools',
    description: 'The programs a mod is made with: what each does, where to get it, and whether it is maintained.',
  },
  {
    from: 'tools/code/vscode.md',
    to: 'tools/code/vscode.md',
    title: 'VS Code',
    description: 'Visual Studio Code, a free source-code editor by Microsoft, and the extensions for Empire at War modding.',
    rename: { 'Recommended extensions': 'Extensions', 'Additional remarks': 'Remarks' },
  },
  {
    from: 'tools/eaw/index.md',
    to: 'tools/eaw/index.md',
    title: 'Empire at War tools',
    description: "Tools made for the game's own file formats.",
  },
  {
    from: 'tools/eaw/map_editor.md',
    to: 'tools/eaw/map_editor.md',
    title: 'Map Editor',
    description: 'The official editor for galactic and tactical maps.',
  },
  {
    from: 'tools/eaw/particle_editor.md',
    to: 'tools/eaw/particle_editor.md',
    title: 'Particle Editor',
    description: "The community editor for the game's particle effects.",
  },
  {
    from: 'tools/eaw/alo_viewer.md',
    to: 'tools/eaw/alo_viewer.md',
    title: 'ALO Viewer',
    description: "The community viewer for the game's models and animations.",
  },
  {
    from: 'tools/modelling/index.md',
    to: 'tools/modelling/index.md',
    title: 'Modelling and texturing',
    description: "The 3D and texturing suites that can produce the game's model, animation and texture formats.",
  },
  {
    from: 'tools/modelling/blender.md',
    to: 'tools/modelling/blender.md',
    title: 'Blender',
    description: 'The free and open source 3D creation suite, with the community Alamo tools for Empire at War.',
    rename: { 'Installation guide and tutorial': 'Installation guide', 'Fixing non-manifolds': 'Non-manifold repair' },
  },
  {
    from: 'tools/modelling/autodesk.md',
    to: 'tools/modelling/autodesk.md',
    title: '3DS Max 6, 8 and 9',
    description: 'The original 3DS Max exporters, for versions 6, 8 and 9 only.',
    rename: { 'UI "shadows" stuck on viewport': 'UI shadows on the viewport' },
  },
  {
    from: 'tools/texturing/substance_suite.md',
    to: 'tools/texturing/substance_suite.md',
    title: 'Substance Suite',
    description: 'Texturing suite; payware.',
  },
  {
    from: 'techdoc/issues/lua/issues.md',
    to: 'lua/known-issues.md',
    title: 'Known issues and quirks',
    description: 'Engine behaviour of the Lua runtime that works against a script author, with what to do instead.',
  },
  {
    from: 'techdoc/reference/lua/eaw-lua-tips.md',
    to: 'lua/tips.md',
    title: 'Lua tips',
    description: 'Practical notes on Lua scripting: error handling, cameras, AI scripting, testing and spawning units.',
  },
  {
    from: 'techdoc/reference/lua/foc-lua-scripts.md',
    to: 'lua/script-categories.md',
    title: 'Script categories',
    description: 'The Forces of Corruption script folders, what each kind of script is for, and the dialog file syntax.',
  },
  {
    from: 'techdoc/reference/lua/lua-script-lifecycle.md',
    to: 'lua/script-lifecycle.md',
    title: 'Script lifecycle',
    description:
      'How the game creates, pools, saves, restores and closes Lua script states, and what that requires of a script.',
  },
  {
    from: 'techdoc/reference/xml/xml-events-rewards.md',
    to: 'xml/story-events-and-rewards.md',
    title: 'Story events and rewards',
    description: 'A reference for the XML story events and rewards in Forces of Corruption.',
  },
];

const libraries = [
  'PGDebug', 'PGBase', 'PGBaseDefinitions', 'PGCommands', 'PGEvents', 'PGMoveUnits',
  'PGSpawnUnits', 'PGStateMachine', 'PGStoryMode', 'PGTaskForce', 'PGAICommands', 'PGInterventions',
];

/** Old page path (relative to docs/, `.md`) -> new URL. */
const urlOf = new Map([
  ['techdoc/index.md', '/xml/'],
  ['techdoc/reference/xml/index.md', '/xml/'],
  ['techdoc/reference/xml/xml-tag-overview.md', '/xml/'],
  ['techdoc/reference/lua/index.md', '/lua/'],
  ['techdoc/reference/lua/luafunctions.md', '/lua/functions/'],
  ['techdoc/reference/lua/libraries/index.md', '/lua/libraries/'],
  ...libraries.map((name) => [`techdoc/reference/lua/libraries/${name.toLowerCase()}.md`, `/lua/libraries/${name}/`]),
  ...pages.map((p) => [p.from, '/' + p.to.replace(/(^|\/)index\.mdx?$/, '$1').replace(/\.mdx?$/, '/')]),
]);

const slug = (text) =>
  text
    .toLowerCase()
    .replace(/<[^>]*>/g, '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-');

/** Old heading slug -> new heading slug, per new URL, from the renames. */
const anchorMoves = new Map();
for (const p of pages) {
  const moves = new Map(Object.entries(p.rename ?? {}).map(([a, b]) => [slug(a), slug(b)]));
  anchorMoves.set(urlOf.get(p.from), moves);
}

const asideKind = {
  note: 'note', info: 'note', abstract: 'note', summary: 'note', quote: 'note',
  tip: 'tip', hint: 'tip', success: 'tip', example: 'tip', important: 'tip',
  warning: 'caution', attention: 'caution', question: 'caution', caution: 'caution',
  danger: 'danger', error: 'danger', bug: 'danger', failure: 'danger',
};

/** The block of lines indented under line `i` (blank or 4-space indented), dedented. */
function indentedBlock(lines, i) {
  const body = [];
  let j = i + 1;
  while (j < lines.length && (lines[j].trim() === '' || /^( {4}|\t)/.test(lines[j]))) {
    body.push(lines[j].replace(/^( {4}|\t)/, ''));
    j++;
  }
  while (body.length && body[body.length - 1].trim() === '') body.pop();
  while (body.length && body[0].trim() === '') body.shift();
  // Keep the blank line that ended the block for the following content.
  return { body, next: j };
}

function convertGridCards(page, lines) {
  const cards = [];
  let current = null;
  for (const line of lines) {
    const head = line.match(/^-\s+(?::[\w-]+:\s*)?__(.+?)__\s*$/);
    if (head) {
      current = { title: head[1], text: [], href: '' };
      cards.push(current);
      continue;
    }
    if (!current) continue;
    const t = line.trim();
    if (t === '' || t === '---') continue;
    const more = t.match(/^\[(?::[\w-]+:\s*)?[^\]]*\]\(([^)]+)\)$/);
    if (more) current.href = urlOf.get(posix.normalize(posix.join(posix.dirname(page.from), more[1]))) ?? more[1];
    else current.text.push(t);
  }
  const attr = (s) => s.replace(/"/g, '&quot;');
  return [
    '<CardGrid>',
    ...cards.map(
      (c) =>
        `  <LinkCard title="${attr(c.title)}" href="${c.href}" description="${attr(
          c.text.join(' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'),
        )}" />`,
    ),
    '</CardGrid>',
  ];
}

function transform(page, text) {
  const imports = new Set();
  const fm = text.match(/^---\n([\s\S]*?)\n---\n/);
  const meta = fm ? parse(fm[1]) ?? {} : {};
  let lines = (fm ? text.slice(fm[0].length) : text).split('\n');

  // Drop the first H1 (Starlight renders the title).
  const h1 = lines.findIndex((l) => /^# /.test(l));
  if (h1 >= 0 && lines.slice(0, h1).every((l) => l.trim() === '')) lines.splice(h1, 1);

  // Heading levels used outside code, mapped in order onto 2, 3, 4, ...
  let fence = false;
  const levels = new Set();
  for (const l of lines) {
    if (/^\s*```/.test(l)) fence = !fence;
    else if (!fence && /^#{1,6} /.test(l)) levels.add(l.match(/^#+/)[0].length);
  }
  const levelMap = new Map([...levels].sort().map((lvl, i) => [lvl, i + 2]));

  const result = [];
  fence = false;
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (/^\s*```/.test(line)) {
      fence = !fence;
      result.push(line);
      continue;
    }
    if (fence) {
      result.push(line);
      continue;
    }
    const heading = line.match(/^(#{1,6}) (.*)$/);
    if (heading) {
      const textPart = heading[2].trim();
      const renamed = page.rename?.[textPart] ?? textPart;
      result.push('#'.repeat(levelMap.get(heading[1].length)) + ' ' + renamed);
      continue;
    }
    const adm = line.match(/^(!!!|\?\?\?\+?)\s+(\w+)(?:\s+"([^"]*)")?\s*$/);
    if (adm) {
      const kind = asideKind[adm[2]] ?? 'note';
      const { body, next } = indentedBlock(lines, i);
      result.push(adm[3] ? `:::${kind}[${adm[3]}]` : `:::${kind}`, ...body, ':::', '');
      i = next - 1;
      continue;
    }
    const tab = line.match(/^===\s+"([^"]*)"\s*$/);
    if (tab) {
      imports.add('Tabs').add('TabItem');
      result.push('<Tabs>');
      let j = i;
      while (j < lines.length && /^===\s+"/.test(lines[j])) {
        const label = lines[j].match(/^===\s+"([^"]*)"/)[1];
        const { body, next } = indentedBlock(lines, j);
        result.push(`<TabItem label="${label}">`, '', ...body, '', '</TabItem>');
        j = next;
        while (j < lines.length && lines[j].trim() === '' && /^===\s+"/.test(lines[j + 1] ?? '')) j++;
      }
      result.push('</Tabs>', '');
      i = j - 1;
      continue;
    }
    if (/^<div class="grid cards" markdown>/.test(line)) {
      imports.add('CardGrid').add('LinkCard');
      const end = lines.findIndex((l, k) => k > i && /^<\/div>/.test(l));
      result.push(...convertGridCards(page, lines.slice(i + 1, end)));
      i = end;
      continue;
    }
    if (line.trim() === '---' && result.length && result[result.length - 1].trim() !== '') result.push('');
    line = line.replace(/:(material|octicons|fontawesome)-[\w-]+:\s?/g, '');
    result.push(line);
  }

  let body = result.join('\n');
  // Relative links to old pages -> new URLs, with renamed anchors followed.
  body = body.replace(/\]\(((?!https?:|#|\/)[^)\s]+?\.md)(#[^)\s]+)?\)/g, (whole, rel, hash) => {
    const target = posix.normalize(posix.join(posix.dirname(page.from), rel));
    const url = urlOf.get(target);
    if (!url) throw new Error(`${page.from}: no new URL for ${rel}`);
    let anchor = hash ?? '';
    const moved = anchor && anchorMoves.get(url)?.get(anchor.slice(1));
    if (moved) anchor = '#' + moved;
    return `](${url}${anchor})`;
  });
  // Same-page anchors to renamed headings.
  const own = anchorMoves.get(urlOf.get(page.from));
  body = body.replace(/\]\(#([^)\s]+)\)/g, (whole, a) => (own?.has(a) ? `](#${own.get(a)})` : whole));
  body = body.replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '').trimEnd() + '\n';

  const front = ['---', `title: ${JSON.stringify(page.title)}`, `description: ${JSON.stringify(page.description)}`];
  if (meta.comments === true) front.push('comments: true');
  front.push('---', '');
  const imp = imports.size
    ? [`import { ${[...imports].join(', ')} } from '@astrojs/starlight/components';`, '', '']
    : [];
  return front.join('\n') + '\n' + imp.join('\n') + body;
}

for (const page of pages) {
  const text = (await readFile(join(src, page.from), 'utf8')).replace(/\r\n/g, '\n');
  const target = join(out, page.to);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, transform(page, text));
  console.log(`${page.from} -> ${page.to}`);
}
