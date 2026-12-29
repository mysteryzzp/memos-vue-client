export type MemoState = 'NORMAL' | 'ARCHIVED';

export type MemoVisibility = 'PRIVATE' | 'PROTECTED' | 'PUBLIC' | 'SPACE';

export type SidebarSection = 'all' | 'pinned' | 'archived';

export interface MemoUser {
  name: string;
  username: string;
  displayName?: string;
  email?: string;
  avatarUrl?: string;
  role?: string;
  description?: string;
  createTime?: string;
}

export interface AttachmentItem {
  name: string;
  createTime?: string;
  filename: string;
  content?: string;
  externalLink?: string;
  type: string;
  size?: string | number;
  memo?: string;
}

export interface MemoItem {
  name: string;
  state: MemoState;
  creator?: string;
  createTime: string;
  updateTime?: string;
  displayTime?: string;
  content: string;
  visibility: MemoVisibility;
  tags?: string[];
  pinned: boolean;
  attachments?: AttachmentItem[];
  snippet?: string;
}

export interface UserStats {
  memoDisplayTimestamps?: string[];
  tagCount?: Record<string, number>;
  tagCounts?: Record<string, number>;
  pinnedMemos?: string[];
  totalMemoCount?: number;
}

export interface ConnectionConfig {
  serverUrl: string;
  token: string;
  user?: MemoUser;
}

export interface ListMemosParams {
  pageSize?: number;
  pageToken?: string;
  state?: MemoState;
  filter?: string;
  orderBy?: string;
}

export interface ListMemosResponse {
  memos: MemoItem[];
  nextPageToken?: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  type: 'success' | 'error' | 'info';
}

export interface TagNode {
  fullTag: string;
  label: string;
  count: number;
  depth: number;
  children: TagNode[];
}
