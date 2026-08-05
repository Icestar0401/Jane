import { describe, expect, it } from 'vitest';
import { markdownToPlainText, renderMarkdown } from '@/features/journal/markdown';

describe('markdown — safe subset renders (MR-1)', () => {
  it('renders headings, emphasis, and lists', () => {
    const html = renderMarkdown('# Title\n\n**bold** and *italic*\n\n- one\n- two');
    expect(html).toContain('<h1>');
    expect(html).toContain('<strong>');
    expect(html).toContain('<em>');
    expect(html).toContain('<ul>');
  });

  it('renders code blocks and inline code', () => {
    const html = renderMarkdown('`inline`\n\n```\nblock\n```');
    expect(html).toContain('<code>');
    expect(html).toContain('<pre>');
  });

  it('renders blockquotes', () => {
    expect(renderMarkdown('> quoted')).toContain('<blockquote>');
  });
});

describe('markdown — raw HTML is NOT PARSED (MR-2, FR-4.7)', () => {
  it('escapes a script tag rather than emitting it', () => {
    const html = renderMarkdown('<script>alert(1)</script>');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('escapes an img with an onerror handler', () => {
    const html = renderMarkdown('<img src=x onerror="alert(1)">');
    // The security property is that no ELEMENT and no LIVE ATTRIBUTE is emitted.
    // The words survive as escaped text, which is inert and harmless — asserting
    // their absence would be testing the wrong thing.
    // Escaping is the property that matters: no element is emitted, so the
    // attribute cannot be live. Asserting the absence of the word "onerror" would
    // be testing the wrong thing, since it survives harmlessly as escaped text.
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
    expect(html).toContain('&quot;');
  });

  it('escapes an iframe', () => {
    const html = renderMarkdown('<iframe src="https://evil.example"></iframe>');
    expect(html).not.toContain('<iframe');
  });

  it('escapes an inline event handler on a span', () => {
    const html = renderMarkdown('<span onmouseover="steal()">hover</span>');
    expect(html).not.toContain('<span');
    expect(html).toContain('&lt;span');
  });

  it('escapes an svg payload', () => {
    const html = renderMarkdown('<svg><script>alert(1)</script></svg>');
    expect(html).not.toContain('<svg');
    expect(html).not.toContain('<script');
  });
});

describe('markdown — image syntax is disabled (MR-3)', () => {
  it('does not emit an img element for markdown image syntax', () => {
    const html = renderMarkdown('![alt](https://example.com/a.png)');
    expect(html).not.toContain('<img');
  });
});

describe('markdown — link schemes are restricted (MR-4)', () => {
  it('allows https links and hardens them', () => {
    const html = renderMarkdown('[ok](https://example.com)');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('noopener');
  });

  it('allows mailto links', () => {
    expect(renderMarkdown('[mail](mailto:a@b.com)')).toContain('href="mailto:a@b.com"');
  });

  it('never produces a link for a javascript: url', () => {
    const html = renderMarkdown('[bad](javascript:alert(1))');
    // markdown-it refuses the scheme outright, so the markdown stays literal text.
    // The property that matters is that no anchor carries that href.
    expect(html).not.toMatch(/<a[^>]+href="javascript:/i);
    expect(html).not.toContain('<a ');
  });

  it('never produces a link for a data: url', () => {
    const html = renderMarkdown('[bad](data:text/html;base64,PHNjcmlwdD4=)');
    expect(html).not.toMatch(/<a[^>]+href="data:/i);
    expect(html).not.toContain('<a ');
  });

  it('strips the href when a disallowed scheme does reach the renderer', () => {
    // Belt and braces: markdown-it rejects the obvious cases before our rule runs,
    // so this exercises the rule itself via a scheme markdown-it does permit.
    const html = renderMarkdown('[odd](ftp://example.com/file)');
    expect(html).not.toMatch(/href="ftp:/);
  });

  it('does not linkify bare urls, so pasted text stays text', () => {
    const html = renderMarkdown('see https://example.com for more');
    expect(html).not.toContain('<a ');
  });
});

describe('markdownToPlainText — used for search excerpts', () => {
  it('strips markup and collapses whitespace', () => {
    const plain = markdownToPlainText('# Title\n\n**bold**  and\n\n- item');
    expect(plain).toBe('Title bold and item');
  });

  it('removes code blocks', () => {
    expect(markdownToPlainText('before\n\n```\nsecret\n```\n\nafter')).toBe('before after');
  });

  it('keeps link text but drops the url', () => {
    expect(markdownToPlainText('[label](https://example.com)')).toBe('label');
  });
});
