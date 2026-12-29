import type { AttachmentItem, MemoItem, MemoVisibility, TagNode } from '@/src/types/memos';

export function toLocalDateKey(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMemoTimestamp(memo: MemoItem): string {
  return memo.displayTime || memo.createTime || memo.updateTime || '';
}

export function formatRelativeTime(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = Date.now();
  const diffSec = Math.floor((now - date.getTime()) / 1000);

  if (diffSec < 60 && diffSec >= 0) return '刚刚';
  if (diffSec < 3600 && diffSec >= 0) return `${Math.floor(diffSec / 60)} 分钟前`;
  if (diffSec < 86400 && diffSec >= 0) return `${Math.floor(diffSec / 3600)} 小时前`;

  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');

  const currentYear = new Date().getFullYear();
  if (y === currentYear) {
    return `${m}-${d} ${hh}:${mm}`;
  }
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export function formatFullTimestamp(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export function formatFileSize(size?: string | number): string {
  const bytes = typeof size === 'string' ? Number.parseInt(size, 10) : size ?? 0;
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isImageAttachment(attachment: AttachmentItem): boolean {
  if (attachment.type?.startsWith('image/')) return true;
  return /\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i.test(attachment.filename || '');
}

export function getVisibilityLabel(visibility: MemoVisibility): string {
  switch (visibility) {
    case 'PRIVATE':
      return '私有';
    case 'PROTECTED':
      return '登录可见';
    case 'PUBLIC':
      return '公开';
    case 'SPACE':
      return '空间';
    default:
      return '私有';
  }
}

export function buildTagTree(tagCountMap: Record<string, number>): TagNode[] {
  const entries = Object.entries(tagCountMap)
    .filter(([key, count]) => key.trim().length > 0 && count > 0)
    .sort((a, b) => a[0].localeCompare(b[0], 'zh-CN'));

  const nodeMap = new Map<string, TagNode>();
  const roots: TagNode[] = [];

  for (const [fullTag, count] of entries) {
    const segments = fullTag.split('/').filter(Boolean);
    let currentPath = '';

    segments.forEach((segment, idx) => {
      currentPath = currentPath ? `${currentPath}/${segment}` : segment;
      let existing = nodeMap.get(currentPath);
      if (!existing) {
        existing = {
          fullTag: currentPath,
          label: segment,
          count: 0,
          depth: idx,
          children: [],
        };
        nodeMap.set(currentPath, existing);
        if (idx === 0) {
          roots.push(existing);
        } else {
          const parentPath = segments.slice(0, idx).join('/');
          nodeMap.get(parentPath)?.children.push(existing);
        }
      }
      if (currentPath === fullTag) {
        existing.count = count;
      }
    });
  }

  return roots;
}

export function sortMemos(memos: MemoItem[]): MemoItem[] {
  return [...memos].sort((a, b) => {
    if (a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }
    const ta = new Date(getMemoTimestamp(a)).getTime() || 0;
    const tb = new Date(getMemoTimestamp(b)).getTime() || 0;
    return tb - ta;
  });
}

export function extractTagsFromContent(content: string): string[] {
  const tags = new Set<string>();
  const stripped = content.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]+`/g, '');
  const regex = /(?:^|[\s(>.,;:!?"'([{，。；：！？、“‘「『（【])#([\p{L}\p{N}_\-/]{1,64})/gu;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(stripped)) !== null) {
    tags.add(match[1]);
  }
  return Array.from(tags);
}
