// Lints the UI string catalogue: nominal register (no second person) and no all-caps words.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ACRONYMS = new Set(['XML', 'LUA', 'MIT', 'URL', 'SARIF', 'JSON', 'CSV', 'DAT', 'MEG', 'ALO', 'ALA', 'TED', 'NLS', 'MDX', 'HTML', 'CSS', 'API', 'LSP', 'SDK', 'GUI', 'UI', 'AI', 'FOC', 'EAW', 'PDF', 'SBOM', 'SPDX']);
const SECOND_PERSON = /\b(you|your|yours|yourself)\b/i;

export function lintCatalogue(catalogue) {
  const problems = [];
  for (const [key, value] of Object.entries(catalogue)) {
    if (typeof value !== 'string') continue;
    if (SECOND_PERSON.test(value)) problems.push(`${key}: second person in "${value}"`);
    for (const word of value.matchAll(/\b[A-Z]{3,}\b/g)) {
      if (!ACRONYMS.has(word[0])) problems.push(`${key}: all-caps word ${word[0]} in "${value}"`);
    }
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = new URL('../src/content/i18n/en.json', import.meta.url);
  const problems = lintCatalogue(JSON.parse(readFileSync(path, 'utf8')));
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('catalogue lint: ok');
}
