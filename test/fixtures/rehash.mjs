// Usage: node test/fixtures/rehash.mjs test/fixtures/schema-mini
// Recomputes baselineHash for the fixture's eaw/_index.json and rewrites it in place.
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { computeBaselineHash } from '../../src/loaders/schema-fetch.ts';

const root = resolve(process.argv[2] ?? 'test/fixtures/schema-mini');
const indexPath = join(root, 'eaw', '_index.json');
const index = JSON.parse(await readFile(indexPath, 'utf8'));
index.baselineHash = await computeBaselineHash(join(root, 'eaw'), index);
await writeFile(indexPath, JSON.stringify(index, null, 2) + '\n');
console.log(`${indexPath}: ${index.baselineHash}`);
