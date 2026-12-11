/**
 * Editorial HTML XSS sanitizer, plain-text sanitizer, and CSV formula-injection guard.
 * Zero-dependency deterministic sanitizer safe for Next.js App Router SSR and API routes.
 */

const STRIP_WITH_CONTENT_TAGS = [
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'applet',
  'form',
  'input',
  'button',
  'select',
  'textarea',
  'svg',
  'math',
  'link',
  'meta',
  'base',
  'noscript',
  'template',
];

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'hr',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'blockquote',
  'pre',
  'code',
  'a',
  'img',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'caption',
  'figure',
  'figcaption',
  'span',
  'div',
  'sub',
  'sup',
]);

const VOID_TAGS = new Set(['br', 'hr', 'img']);

const TAG_ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(['href', 'title', 'target', 'rel', 'class']),
  img: new Set(['src', 'alt', 'title', 'width', 'height', 'loading', 'referrerpolicy', 'class']),
  th: new Set(['colspan', 'rowspan', 'scope', 'class']),
  td: new Set(['colspan', 'rowspan', 'class']),
};

const GLOBAL_ALLOWED_ATTRS = new Set(['class', 'dir', 'lang']);

/** Decode numeric & basic named HTML entities so obfuscated URI schemes cannot hide. */
function decodeBasicEntities(input: string): string {
  return input
    .replace(/&#(\d+);?/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&colon;/gi, ':')
    .replace(/&newline;/gi, '\n')
    .replace(/&tab;/gi, '\t')
    .replace(/&amp;/gi, '&');
}

/**
 * Validates a URL used inside href/src/action attributes.
 * Blocks javascript:, vbscript:, data:, file: and control-character obfuscation.
 */
export function sanitizeSafeHrefOrSrc(
  rawValue: string,
  options: { allowMailto?: boolean } = {}
): string | null {
  if (!rawValue) return null;
  const decoded = decodeBasicEntities(rawValue);
  // Strip ASCII control chars (0x00-0x1F, 0x7F) and whitespace before checking scheme
  const normalized = decoded.replace(/[\u0000-\u0020\u007F]+/g, '');
  if (!normalized) return null;

  const lower = normalized.toLowerCase();

  // Relative paths or fragment anchors
  if (lower.startsWith('/') && !lower.startsWith('//')) {
    return rawValue.trim();
  }
  if (lower.startsWith('#')) {
    return rawValue.trim();
  }

  // Explicitly check scheme
  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    return rawValue.trim();
  }
  if (options.allowMailto && lower.startsWith('mailto:')) {
    return rawValue.trim();
  }

  // Block everything else (javascript:, vbscript:, data:, file:, protocol-relative //, etc.)
  return null;
}

function escapeAttrValue(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function parseAndSanitizeAttributes(tagName: string, rawAttrs: string): string {
  if (!rawAttrs || !rawAttrs.trim()) {
    return tagName === 'img' ? ' referrerpolicy="no-referrer"' : '';
  }

  const allowedForTag = TAG_ALLOWED_ATTRS[tagName];
  const kept: Map<string, string> = new Map();

  // Match key="val", key='val', key=val, or boolean attr
  const attrRegex = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;

  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const attrName = match[1].toLowerCase();
    const attrVal = match[2] ?? match[3] ?? match[4] ?? '';

    // Never allow any event handler or dangerous scripting attributes
    if (attrName.startsWith('on') || attrName === 'srcdoc' || attrName === 'formaction' || attrName === 'style') {
      continue;
    }

    const isAllowed =
      GLOBAL_ALLOWED_ATTRS.has(attrName) ||
      (allowedForTag !== undefined && allowedForTag.has(attrName));

    if (!isAllowed) continue;

    if (attrName === 'href') {
      const safeHref = sanitizeSafeHrefOrSrc(attrVal, { allowMailto: true });
      if (safeHref) kept.set('href', safeHref);
      continue;
    }

    if (attrName === 'src') {
      const safeSrc = sanitizeSafeHrefOrSrc(attrVal, { allowMailto: false });
      if (safeSrc) kept.set('src', safeSrc);
      continue;
    }

    if (attrName === 'target') {
      if (attrVal === '_blank' || attrVal === '_self') {
        kept.set('target', attrVal);
      }
      continue;
    }

    if (attrName === 'rel') {
      kept.set('rel', 'noopener noreferrer');
      continue;
    }

    if (attrName === 'width' || attrName === 'height' || attrName === 'colspan' || attrName === 'rowspan') {
      if (/^\d{1,5}$/.test(attrVal.trim())) {
        kept.set(attrName, attrVal.trim());
      }
      continue;
    }

    if (attrName === 'class') {
      const safeClass = attrVal.replace(/[^a-zA-Z0-9_\-\s]/g, '').trim();
      if (safeClass) kept.set('class', safeClass);
      continue;
    }

    kept.set(attrName, attrVal.trim());
  }

  if (tagName === 'a' && kept.get('target') === '_blank') {
    kept.set('rel', 'noopener noreferrer');
  }
  if (tagName === 'img' && !kept.has('referrerpolicy')) {
    kept.set('referrerpolicy', 'no-referrer');
  }

  if (kept.size === 0) return '';

  const parts: string[] = [];
  for (const [k, v] of kept.entries()) {
    parts.push(`${k}="${escapeAttrValue(v)}"`);
  }
  return ' ' + parts.join(' ');
}

/**
 * Sanitizes editorial HTML content against XSS while preserving safe editorial markup
 * (<p>, <h2>, <h3>, <h4>, <ul>, <ol>, <li>, <strong>, <em>, <a>, <img>, <blockquote>, <table>, etc.).
 */
export function sanitizeEditorialHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== 'string') return '';

  let clean = rawHtml;

  // 1. Remove HTML comments (can hide conditional scripts or break parsers)
  clean = clean.replace(/<!--[\s\S]*?-->/g, '');

  // 2. Remove dangerous tags along with their inner content (repeat pass for nested evasion)
  for (let pass = 0; pass < 2; pass++) {
    for (const tag of STRIP_WITH_CONTENT_TAGS) {
      const paired = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`, 'gi');
      const selfClosingOrUnclosed = new RegExp(`<\\/?${tag}\\b[^>]*\\/?>`, 'gi');
      clean = clean.replace(paired, '').replace(selfClosingOrUnclosed, '');
    }
  }

  // 3. Process remaining HTML tags against the allowlist
  clean = clean.replace(/<(\/?)([a-zA-Z0-9-]+)([^>]*)>/g, (_full, slash: string, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      return '';
    }
    if (slash === '/') {
      return VOID_TAGS.has(tag) ? '' : `</${tag}>`;
    }
    const sanitizedAttrs = parseAndSanitizeAttributes(tag, rawAttrs || '');
    return VOID_TAGS.has(tag) ? `<${tag}${sanitizedAttrs} />` : `<${tag}${sanitizedAttrs}>`;
  });

  // 4. Neutralize any leftover unclosed dangerous opening fragments like "<script"
  clean = clean.replace(/<\s*(script|iframe|object|embed|svg|math)\b/gi, '&lt;$1');

  return clean.trim();
}

/** Strip all HTML tags and control characters from plain-text fields. */
export function sanitizePlainText(input: string, maxLen = 500): string {
  if (!input || typeof input !== 'string') return '';
  return input
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/** Escape a CSV cell to prevent spreadsheet formula injection (=, +, -, @, tab, CR). */
export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmedLeading = str.replace(/^[\s]+/, '');
  const neutralized = /^[=+\-@\t\r]/.test(trimmedLeading) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
