// Writes data/story-types.json, the families of the story event and reward types, from the review
// page they are drafted on. A stopgap until the schema carries them, as it does the display names.
// Usage: node tools/story-types/snapshot.mjs <saved review page.html> <saved store dir>
//   The store directory holds one JSON file per document: families/ and familyOf/.
// Edit the families on the review page, not in the output.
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

const types = constant('TYPES');
const drafts = constant('FAMILY_DRAFT');
const edits = collection('families');
const moves = collection('familyOf');

const families = constant('FAMILIES').map((f) => ({ id: f.id, label: edits[f.id]?.label ?? f.label, description: f.description }));
for (const [id, e] of Object.entries(edits)) if (e.added) families.push({ id, label: e.label, description: e.description ?? '' });
const known = new Set(families.map((f) => f.id));

const out = { families, event: {}, reward: {} };
for (const t of types) {
  const chosen = moves[`${t.kind}-${t.name}`]?.family;
  out[t.kind][t.name] = known.has(chosen) ? chosen : drafts[`${t.kind}:${t.name}`].f;
}
const file = fileURLToPath(new URL('../../data/story-types.json', import.meta.url));
writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
console.log(`${Object.keys(out.event).length} events, ${Object.keys(out.reward).length} rewards, ${families.length} families -> ${file}`);
