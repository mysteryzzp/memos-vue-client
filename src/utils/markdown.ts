import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/common';
import { Marked } from 'marked';

const TAG_REGEX = /(^|[\s(>.,;:!?"'([{，。；：！？、“‘「『（【])#([\p{L}\p{N}_\-/]{1,64})/gu;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

function createMarkedInstance(): Marked {
  const instance = new Marked({
    gfm: true,
    breaks: true,
  });

  instance.use({
    renderer: {
      code(token) {
        const rawCode = token.text ?? '';
        const rawLang = (token.lang ?? '').trim().split(/\s+/)[0].toLowerCase();
        const isPlainText = rawLang === 'text' || rawLang === 'plaintext' || rawLang === 'txt';

        let highlighted = '';
        let displayLang = rawLang;

        if (isPlainText) {
          highlighted = escapeHtml(rawCode);
        } else if (rawLang && hljs.getLanguage(rawLang)) {
          highlighted = hljs.highlight(rawCode, {
            language: rawLang,
            ignoreIllegals: true,
          }).value;
        } else if (rawCode.trim().length > 0) {
          const auto = hljs.highlightAuto(rawCode);
          highlighted = auto.value;
          if (!displayLang && auto.language) {
            displayLang = auto.language;
          }
        } else {
          highlighted = escapeHtml(rawCode);
        }

        const langClass = displayLang ? ` language-${escapeAttr(displayLang)}` : '';
        const langLabel = displayLang
          ? `<span class="memo-code-lang">${escapeHtml(displayLang)}</span>`
          : `<span class="memo-code-lang"></span>`;

        return `<div class="memo-code-block"><div class="memo-code-header">${langLabel}<button type="button" class="memo-code-copy" data-copy-code="true">复制</button></div><pre><code class="hljs${langClass}">${highlighted}</code></pre></div>\n`;
      },
      listitem(this: unknown, token) {
        const renderer = this as {
          parser: { parse: (tokens: unknown[]) => string; parseInline: (tokens: unknown[]) => string };
        };
        const rawText = renderer.parser.parse(token.tokens);
        if (token.task) {
          const checked = token.checked ? ' checked' : '';
          return `<li class="memo-task-item"><input type="checkbox" disabled${checked} /><div>${rawText.replace(/^<input[^>]*>/, '')}</div></li>\n`;
        }
        return `<li>${rawText}</li>\n`;
      },
      link(this: unknown, token) {
        const renderer = this as { parser: { parseInline: (tokens: unknown[]) => string } };
        const href = token.href || '';
        const text = renderer.parser.parseInline(token.tokens);
        const safeHref = /^(https?:|mailto:|\/|#)/i.test(href) ? href : '#';
        const isExternal = /^https?:/i.test(safeHref);
        const attrs = isExternal
          ? ` target="_blank" rel="noopener noreferrer"`
          : '';
        return `<a href="${escapeAttr(safeHref)}"${attrs}>${text}</a>`;
      },
      image(token) {
        const src = token.href || '';
        const alt = token.text || '图片';
        if (!/^(https?:|\/|blob:|data:image\/)/i.test(src)) {
          return '';
        }
        return `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}" loading="lazy" referrerpolicy="no-referrer" />`;
      },
    },
  });

  return instance;
}

const markedInstance = createMarkedInstance();

/**
 * Transform inline #tags outside code blocks / inline code / HTML attributes into interactive spans.
 */
function highlightInlineTags(html: string): string {
  const container = document.createElement('div');
  container.innerHTML = html;

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const targets: Text[] = [];
  let node = walker.nextNode();
  while (node) {
    const parentEl = node.parentElement;
    if (
      !parentEl?.closest('pre, code, a, button, script, style')
    ) {
      targets.push(node as Text);
    }
    node = walker.nextNode();
  }

  for (const textNode of targets) {
    const value = textNode.nodeValue ?? '';
    if (!value.includes('#')) continue;
    TAG_REGEX.lastIndex = 0;
    if (!TAG_REGEX.test(value)) continue;

    TAG_REGEX.lastIndex = 0;
    const fragment = document.createDocumentFragment();
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = TAG_REGEX.exec(value)) !== null) {
      const prefix = match[1];
      const tagName = match[2];
      const matchStart = match.index;
      const prefixEnd = matchStart + prefix.length;

      if (prefixEnd > lastIndex) {
        fragment.appendChild(document.createTextNode(value.slice(lastIndex, prefixEnd)));
      }

      const span = document.createElement('span');
      span.className = 'memo-inline-tag';
      span.setAttribute('data-tag', tagName);
      span.setAttribute('role', 'button');
      span.setAttribute('tabindex', '0');
      span.textContent = `#${tagName}`;
      fragment.appendChild(span);

      lastIndex = matchStart + match[0].length;
    }

    if (lastIndex < value.length) {
      fragment.appendChild(document.createTextNode(value.slice(lastIndex)));
    }

    textNode.parentNode?.replaceChild(fragment, textNode);
  }

  return container.innerHTML;
}

export function renderMarkdownSafe(markdown: string): string {
  if (!markdown) return '';
  const rawHtml = markedInstance.parse(markdown, { async: false }) as string;
  const sanitized = DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    ALLOWED_ATTR: [
      'href',
      'target',
      'rel',
      'src',
      'alt',
      'title',
      'class',
      'type',
      'checked',
      'disabled',
      'loading',
      'referrerpolicy',
      'data-tag',
      'data-copy-code',
      'role',
      'tabindex',
    ],
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
  });

  return highlightInlineTags(sanitized);
}
