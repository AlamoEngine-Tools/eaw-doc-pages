// Writes data/story-types.json, the display names and families of the story event and reward
// types, from the review page they are drafted on. A stopgap until the schema carries them.
// Usage: node tools/story-types/snapshot.mjs <saved review page.html> <saved store dir>
//   The store directory holds one JSON file per document: overrides/, families/ and familyOf/.
// Edit the names on the review page, not in the output.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [page, store] = process.argv.slice(2);
if (!page || !store) throw new Error('usage: snapshot.mjs <page.html> <store dir>');
const html = readFileSync(page, 'utf8');
const constant = (name) => JSON.parse(new RegExp(`^const ${name} = (.*);\r?$`, 'm').exec(html)[1]);
const collection = (name) => {
  const dir = join(store, name);
  if (!existsSync(dir)) return {};
  const doc = (f) => {
    const json = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    return json.data ?? json;
  };
  return Object.fromEntries(readdirSync(dir).map((f) => [f.replace(/\.json$/, ''), doc(f)]));
};

// The drafts are in sentence case, the reviewed names in title case; the site shows title case.
const LOWER = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'on', 'in', 'into', 'to', 'with', 'from', 'for', 'by', 'at']);
const titleCase = (s) => s.split(' ').map((w, i) => (i && LOWER.has(w) ? w : w[0] === '(' ? `(${w[1].toUpperCase()}${w.slice(2)}` : w[0].toUpperCase() + w.slice(1))).join(' ');

const types = constant('TYPES');
const drafts = constant('FAMILY_DRAFT');
const overrides = collection('overrides');
const edits = collection('families');
const moves = collection('familyOf');

const families = constant('FAMILIES').map((f) => ({ id: f.id, label: edits[f.id]?.label ?? f.label, description: f.description }));
for (const [id, e] of Object.entries(edits)) if (e.added) families.push({ id, label: e.label, description: e.description ?? '' });
const known = new Set(families.map((f) => f.id));

const events = new Set(types.filter((t) => t.kind === 'event').map((t) => t.name));
const out = { families, event: {}, reward: {} };
for (const t of types) {
  const key = t.kind === 'reward' && events.has(t.name) ? `reward-${t.name}` : t.name;
  const chosen = moves[`${t.kind}-${t.name}`]?.family;
  const family = known.has(chosen) ? chosen : drafts[`${t.kind}:${t.name}`].f;
  out[t.kind][t.name] = { label: overrides[key]?.name ?? titleCase(t.label), family };
}
const file = fileURLToPath(new URL('../../data/story-types.json', import.meta.url));
writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
console.log(`${Object.keys(out.event).length} events, ${Object.keys(out.reward).length} rewards, ${families.length} families -> ${file}`);
