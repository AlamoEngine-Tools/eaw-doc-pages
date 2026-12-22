import { createSatteriMarkdownProcessor } from '@astrojs/markdown-satteri';
import { describe, expect, test } from 'vitest';
import { renderInline, renderReleases, renderSettings } from '../src/lib/editor-pages';
import { isSafeHref, sanitizeHtml } from '../src/lib/sanitize-html';

describe('sanitizeHtml', () => {
  test('a script element goes with its content', () => {
    const out = sanitizeHtml('<p>Hello <script>alert(1)</script>world</p>');
    expect(out).toBe('<p>Hello world</p>');
  });

  test('style, iframe and object go with their content; other unknown elements keep their text', () => {
    expect(sanitizeHtml('a<style>p{}</style>b<iframe src=x>hi</iframe>c<object>o</object>d')).toBe('abcd');
    expect(sanitizeHtml('<div><span>text</span></div>')).toBe('text');
  });

  test('event handler and other attributes are gone', () => {
    const out = sanitizeHtml('<p onclick="x()" class="c">a <img src=x onerror=alert(2)> <a href="/x" onmouseover="y()" target="_blank">l</a></p>');
    expect(out).toBe('<p>a  <a href="/x">l</a></p>');
    expect(out).not.toMatch(/onerror|onclick|onmouseover|class|target/);
  });

  test('a javascript: link loses its href, however it is spelled', () => {
    for (const href of ['javascript:alert(1)', ' JaVaScRiPt:alert(1)', 'java&#x09;script:alert(1)', '&#106;avascript:alert(1)', 'data:text/html,x', 'vbscript:x', '//evil.example/x']) {
      expect(sanitizeHtml(`<a href="${href}">x</a>`), href).toBe('<a>x</a>');
    }
  });

  test('http, https, mailto, fragment and site-relative links stay', () => {
    for (const href of ['http://a.example/', 'https://a.example/?q=1&amp;r=2', 'mailto:a@b.example', '#top', '/eaw-edit/setup/', 'setup/']) {
      expect(isSafeHref(href), href).toBe(true);
    }
    expect(sanitizeHtml('<a href="https://x.example/" title="T">x</a>')).toBe('<a href="https://x.example/" title="T">x</a>');
  });

  test('attributes are decoded once and escaped once', () => {
    expect(sanitizeHtml('<a href="https://a.example/?q=1&amp;r=2">x</a>')).toBe('<a href="https://a.example/?q=1&amp;r=2">x</a>');
    expect(sanitizeHtml('<a href="/x" title="say &quot;hi&quot;">x</a>')).toBe('<a href="/x" title="say &quot;hi&quot;">x</a>');
    expect(sanitizeHtml('<a title=\'a"b\'>x</a>')).toBe('<a title="a&quot;b">x</a>');
  });

  test('allowed markup survives', () => {
    const html = '<p><strong>b</strong> <em>e</em> <code>c</code></p><ul><li>one</li></ul><table><thead><tr><th>h</th></tr></thead><tbody><tr><td>d</td></tr></tbody></table><h4>t</h4>';
    expect(sanitizeHtml(html)).toBe(html);
  });

  test('a stray angle bracket and a comment cannot open a tag', () => {
    expect(sanitizeHtml('1 < 2 <!-- x --> and <b')).toBe('1 &lt; 2  and &lt;b');
  });
});

describe('through the real Markdown pipeline', () => {
  const real = async (md: string) => {
    const processor = await createSatteriMarkdownProcessor();
    return (await processor.render(md)).code;
  };
  const bad = 'Hello <script>alert(1)</script> and <img src=x onerror=alert(2)> and [x](javascript:alert(3)) and **bold** and `code` and [ok](https://a.example/).\n\n- one\n- two';

  test('a description renders without executable markup and keeps allowed markup', async () => {
    const [setting] = await renderSettings([{ id: 's', type: 'string', description: bad, group: 'game' }], real);
    const html = setting.html!;
    expect(html).not.toMatch(/<script|onerror|javascript:|<img/i);
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<code>code</code>');
    expect(html).toContain('<a href="https://a.example/">ok</a>');
    expect(html).toContain('<li>one</li>');
  });

  test('an enum description and a changelog entry are filtered the same way', async () => {
    expect(await renderInline('x <script>alert(1)</script> **y**', real)).not.toMatch(/script|alert/);
    const [release] = await renderReleases([{ version: '1.0.0', sections: [{ title: 'Fixes', entries: ['**a** <img src=x onerror=alert(2)>'] }] }], real);
    const html = release.sections[0].html!;
    expect(html).not.toMatch(/onerror|<img/);
    expect(html).toContain('<strong>a</strong>');
  });
});
