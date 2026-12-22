import { expect, test } from 'vitest';
import { keybindingsInHtml, parseKeys } from '../src/lib/keys';

test('keys and combinations are recognised', () => {
  expect(parseKeys('F12')).toEqual(['F12']);
  expect(parseKeys('Ctrl+Click')).toEqual(['Ctrl', 'Click']);
  expect(parseKeys('Shift+F12')).toEqual(['Shift', 'F12']);
  expect(parseKeys('Ctrl+.')).toEqual(['Ctrl', '.']);
  expect(parseKeys('Ctrl+Shift+M')).toEqual(['Ctrl', 'Shift', 'M']);
  expect(parseKeys('Shift+Alt+Right')).toEqual(['Shift', 'Alt', 'Right']);
  expect(parseKeys('Page Up')).toEqual(['Page Up']);
});

test('code that only looks like keys stays code', () => {
  for (const code of ['M', '.', 'F13', 'Click+Ctrl', 'Ctrl+', 'Ctrl + C', 'Max_Speed', 't12', 'OnEnter', 'Ctrl+Foo', 'Ctrl+<']) {
    expect(parseKeys(code), code).toBeUndefined();
  }
});

test('inline key code becomes a keybinding label; other code and block code stay', () => {
  const html = '<p><code dir="auto">Ctrl+.</code> on <code dir="auto">Max_Speed</code></p><pre class="x"><code>F12</code></pre>';
  expect(keybindingsInHtml(html)).toBe(
    '<p><kbd class="keybinding"><kbd>Ctrl</kbd>+<kbd>.</kbd></kbd> on <code dir="auto">Max_Speed</code></p><pre class="x"><code>F12</code></pre>',
  );
});
