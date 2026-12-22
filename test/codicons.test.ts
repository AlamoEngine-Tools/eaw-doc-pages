import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import Codicon from '../src/components/Codicon.astro';
import { CODICONS } from '../src/lib/codicons';
import { render } from './components/helpers';

test('every Codicon the site names ships in @vscode/codicons', () => {
  const dir = join(import.meta.dirname, '..', 'node_modules', '@vscode', 'codicons', 'src', 'icons');
  expect(CODICONS.filter((name) => !existsSync(join(dir, `${name}.svg`)))).toEqual([]);
});

test('a Codicon is decorative unless it carries a label', async () => {
  const plain = await render(Codicon, { name: 'symbol-class' });
  expect(plain).toContain('aria-hidden="true"');
  expect(plain).toContain('fill="currentColor"');
  const named = await render(Codicon, { name: 'warning', label: 'Warning "x"' });
  expect(named).toContain('role="img"');
  expect(named).toContain('aria-label="Warning &#34;x&#34;"');
  expect(named).not.toContain('aria-hidden');
});
