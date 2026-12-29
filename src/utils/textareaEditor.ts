const INDENT = '  ';

/**
 * Replace a range in a native textarea while preserving the browser's undo/redo stack.
 */
function replaceRangePreservingUndo(
  el: HTMLTextAreaElement,
  start: number,
  end: number,
  replacement: string,
  selectionMode: 'end' | 'preserve-range' = 'end',
  nextSelStart?: number,
  nextSelEnd?: number
): void {
  el.focus();
  el.setSelectionRange(start, end);

  let applied = false;
  try {
    applied = document.execCommand('insertText', false, replacement);
  } catch {
    applied = false;
  }

  if (!applied) {
    el.setRangeText(replacement, start, end, 'end');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  if (
    selectionMode === 'preserve-range' &&
    typeof nextSelStart === 'number' &&
    typeof nextSelEnd === 'number'
  ) {
    el.setSelectionRange(nextSelStart, nextSelEnd);
  }
}

interface PrefixMatch {
  prefixLength: number;
  isEmptyContent: boolean;
  nextLinePrefix: string;
}

function matchListOrQuotePrefix(lineBeforeCursor: string, lineAfterCursor: string): PrefixMatch | null {
  // 1. Task list: "- [ ] ", "* [x] ", "+ [X] "
  const taskMatch = lineBeforeCursor.match(/^(\s*)([-*+])(\s+\[)[ xX](\]\s+)(.*)$/);
  if (taskMatch) {
    const [, indent, marker, openBracket, closeBracket, bodyBefore] = taskMatch;
    const prefix = `${indent}${marker}${openBracket} ${closeBracket}`;
    const body = `${bodyBefore}${lineAfterCursor}`.trim();
    return {
      prefixLength: prefix.length,
      isEmptyContent: body.length === 0,
      nextLinePrefix: `${indent}${marker} [ ] `,
    };
  }

  // 2. Unordered list: "- ", "* ", "+ "
  const ulMatch = lineBeforeCursor.match(/^(\s*)([-*+])(\s+)(.*)$/);
  if (ulMatch) {
    const [, indent, marker, spaces, bodyBefore] = ulMatch;
    const prefix = `${indent}${marker}${spaces}`;
    const body = `${bodyBefore}${lineAfterCursor}`.trim();
    return {
      prefixLength: prefix.length,
      isEmptyContent: body.length === 0,
      nextLinePrefix: prefix,
    };
  }

  // 3. Ordered list: "1. ", "2) "
  const olMatch = lineBeforeCursor.match(/^(\s*)(\d+)([.)])(\s+)(.*)$/);
  if (olMatch) {
    const [, indent, numStr, punct, spaces, bodyBefore] = olMatch;
    const prefix = `${indent}${numStr}${punct}${spaces}`;
    const body = `${bodyBefore}${lineAfterCursor}`.trim();
    const nextNum = Number.parseInt(numStr, 10) + 1;
    return {
      prefixLength: prefix.length,
      isEmptyContent: body.length === 0,
      nextLinePrefix: `${indent}${nextNum}${punct}${spaces}`,
    };
  }

  // 4. Blockquote: "> ", ">> "
  const quoteMatch = lineBeforeCursor.match(/^(\s*)(>+)(\s*)(.*)$/);
  if (quoteMatch) {
    const [, indent, arrows, spaces, bodyBefore] = quoteMatch;
    const prefix = `${indent}${arrows}${spaces}`;
    const body = `${bodyBefore}${lineAfterCursor}`.trim();
    return {
      prefixLength: prefix.length,
      isEmptyContent: body.length === 0,
      nextLinePrefix: `${indent}${arrows}${spaces || ' '}`,
    };
  }

  return null;
}

/**
 * Handle smart Markdown Enter behavior on a plain textarea.
 * Returns true if the event was handled.
 */
export function handleSmartEnter(event: KeyboardEvent, el: HTMLTextAreaElement): boolean {
  if (event.isComposing || event.keyCode === 229) return false;
  if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return false;
  if (event.key !== 'Enter') return false;

  const start = el.selectionStart;
  const end = el.selectionEnd;
  const value = el.value;

  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const lineEndIndex = value.indexOf('\n', end);
  const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex;

  const lineBeforeCursor = value.slice(lineStart, start);
  const lineAfterCursor = value.slice(end, lineEnd);

  const match = matchListOrQuotePrefix(lineBeforeCursor, lineAfterCursor);
  if (!match) return false;

  // Do not hijack Enter when cursor is placed inside the list/quote marker prefix itself
  if (start - lineStart < match.prefixLength) return false;

  event.preventDefault();

  if (match.isEmptyContent) {
    // Empty item: clear the prefix and move to a new blank line
    replaceRangePreservingUndo(el, lineStart, lineEnd, '\n');
  } else {
    replaceRangePreservingUndo(el, start, end, `\n${match.nextLinePrefix}`);
  }
  return true;
}

/**
 * Handle Tab / Shift+Tab indentation for single cursor or multi-line selections.
 * Returns true if the event was handled.
 */
export function handleSmartTab(event: KeyboardEvent, el: HTMLTextAreaElement): boolean {
  if (event.isComposing || event.keyCode === 229) return false;
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  if (event.key !== 'Tab') return false;

  event.preventDefault();

  const start = el.selectionStart;
  const end = el.selectionEnd;
  const value = el.value;

  const hasSelection = start !== end;
  const blockStart = value.lastIndexOf('\n', start - 1) + 1;
  const blockEndIdx = value.indexOf('\n', end);
  const blockEnd = blockEndIdx === -1 ? value.length : blockEndIdx;
  const selectedLinesText = value.slice(blockStart, blockEnd);
  const isMultiLine = selectedLinesText.includes('\n');

  if (!event.shiftKey && !isMultiLine && !hasSelection) {
    replaceRangePreservingUndo(el, start, end, INDENT);
    return true;
  }

  const lines = selectedLinesText.split('\n');
  let firstLineDelta = 0;
  let totalDelta = 0;

  const transformedLines = lines.map((line, idx) => {
    if (event.shiftKey) {
      let removed = 0;
      if (line.startsWith(INDENT)) {
        removed = INDENT.length;
      } else if (line.startsWith('\t') || line.startsWith(' ')) {
        removed = 1;
      }
      if (idx === 0) firstLineDelta = -removed;
      totalDelta -= removed;
      return line.slice(removed);
    }
    if (idx === 0) firstLineDelta = INDENT.length;
    totalDelta += INDENT.length;
    return `${INDENT}${line}`;
  });

  const replacement = transformedLines.join('\n');
  if (replacement === selectedLinesText) return true;

  const nextSelStart = Math.max(blockStart, start + firstLineDelta);
  const nextSelEnd = Math.max(nextSelStart, end + totalDelta);

  replaceRangePreservingUndo(
    el,
    blockStart,
    blockEnd,
    replacement,
    'preserve-range',
    nextSelStart,
    nextSelEnd
  );
  return true;
}
