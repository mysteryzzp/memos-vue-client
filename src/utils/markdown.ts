import DOMPurify from 'dompurify';
import { Marked } from 'marked';

const TAG_REGEX = /(^|[\s(>.,;:!?"'([{，。；：！？、“‘「『（【])#([\p{L}\p{N}_\-/]{1,64})/gu;

function createMarkedInstance(): Marked {
  const instance = new Marked({
    gfm: true,
    breaks: true,
  });

  instance.use({
    renderer: {
      listitem(this: unknown, token) {
        const renderer = this as {
          parser: { parse: (tokens: unknown[]) => string; parseInline: (tokens: unknown[]) => string };
        };
        const rawText = token.task
          ? renderer.parser.parse(token.tokens)
          : renderer.parser.parse(token.tokens);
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

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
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
    const parentTag = node.parentElement?.tagName.toLowerCase();
    if (
      parentTag !== 'code' &&
      parentTag !== 'pre' &&
      parentTag !== 'a' &&
      parentTag !== 'script' &&
      parentTag !== 'style'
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
      'role',
      'tabindex',
    ],
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
  });

  return highlightInlineTags(sanitized);
}
