/**
 * Markdown rendering — MR-1 to MR-5, Q4:A.
 *
 * Raw HTML is NOT PARSED, rather than parsed and then sanitised. That is a
 * stronger guarantee: there is no sanitiser that has to be correct forever. With
 * the Security extension off for this project there is no compliance gate that
 * would catch a sanitiser regression, so the stronger option is the right one.
 *
 * Markdown image syntax is also disabled: attachments (S11) are the image path,
 * and a second weaker path adds risk for no gain.
 */
import MarkdownIt from 'markdown-it';

const ALLOWED_SCHEMES = ['http:', 'https:', 'mailto:'];

const md = new MarkdownIt({
  // MR-2: raw HTML is never parsed into markup.
  html: false,
  // Only explicit link syntax becomes a link, so pasted text stays text.
  linkify: false,
  typographer: false,
  breaks: true,
});

// MR-3: no markdown images.
md.disable(['image']);

/**
 * MR-4: restrict link schemes. markdown-it already refuses a few, but this makes
 * the allowlist explicit and covers `javascript:` and `data:` unambiguously.
 */
const defaultLinkOpen =
  md.renderer.rules.link_open ??
  ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  const href = token?.attrGet('href');

  if (href !== null && href !== undefined) {
    let safe = false;
    try {
      // Relative URLs have no scheme and are safe; a base is supplied so they parse.
      const parsed = new URL(String(href), 'https://local.invalid');
      safe = ALLOWED_SCHEMES.includes(parsed.protocol);
    } catch {
      safe = false;
    }
    if (!safe) {
      token?.attrSet('href', '');
    } else {
      // External links should not leak the referrer or gain window access.
      token?.attrSet('rel', 'noopener noreferrer nofollow');
    }
  }

  return defaultLinkOpen(tokens, idx, options, env, self);
};

/** Renders entry markdown to HTML. Safe by construction, not by cleanup. */
export function renderMarkdown(source: string): string {
  return md.render(source);
}

/** Plain text for search excerpts and previews. Strips all markup. */
export function markdownToPlainText(source: string): string {
  return source
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    // Leading list markers and blockquote markers, per line. Without this an
    // excerpt reads "- item" instead of "item".
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/[*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
