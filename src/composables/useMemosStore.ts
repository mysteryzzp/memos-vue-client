import { computed, ref } from 'vue';
import { buildMemoFilter, MemosApiClient, MemosApiError, normalizeServerUrl } from '@/src/api/memos';
import { clearMediaCache } from '@/src/composables/useMediaCache';
import { pushToast } from '@/src/composables/useToast';
import type {
  AttachmentItem,
  ConnectionConfig,
  MemoItem,
  MemoUser,
  MemoVisibility,
  SidebarSection,
} from '@/src/types/memos';
import {
  buildTagTree,
  getMemoTimestamp,
  sortMemos,
  toLocalDateKey,
} from '@/src/utils/format';
import { toggleTaskAtIndex } from '@/src/utils/markdown';

const CONFIG_KEY = 'zhijian_memos_connection';
const PAGE_SIZE = 20;

const client = ref<MemosApiClient | null>(null);
const serverUrl = ref('');
const token = ref('');
const user = ref<MemoUser | null>(null);
const initialized = ref(false);
const connecting = ref(false);
const connectError = ref('');

const memos = ref<MemoItem[]>([]);
const nextPageToken = ref<string | undefined>(undefined);
const loading = ref(false);
const loadingMore = ref(false);
const listError = ref('');

const section = ref<SidebarSection>('all');
const search = ref('');
const selectedTag = ref('');
const selectedDate = ref('');

const tagCounts = ref<Record<string, number>>({});
const activityDateCounts = ref<Record<string, number>>({});
const normalCount = ref(0);
const pinnedCount = ref(0);
const archivedCount = ref(0);
const statsLoaded = ref(false);

const lightboxAttachments = ref<AttachmentItem[]>([]);
const lightboxIndex = ref(-1);

let fetchSeq = 0;

function loadStoredConfig(): ConnectionConfig | null {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ConnectionConfig;
    if (parsed?.serverUrl && parsed?.token) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

function saveConfig(config: ConnectionConfig): void {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

function clearConfig(): void {
  try {
    localStorage.removeItem(CONFIG_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function bootstrapConnection(): Promise<void> {
  if (initialized.value) return;
  const stored = loadStoredConfig();
  if (!stored) {
    initialized.value = true;
    return;
  }
  serverUrl.value = stored.serverUrl;
  token.value = stored.token;
  try {
    await connect(stored.serverUrl, stored.token, true);
  } catch {
    // Keep stored credentials visible in form for correction if needed
  } finally {
    initialized.value = true;
  }
}

export async function connect(
  rawUrl: string,
  rawToken: string,
  silent = false
): Promise<boolean> {
  connectError.value = '';
  let normalizedUrl = '';
  try {
    normalizedUrl = normalizeServerUrl(rawUrl);
  } catch (error) {
    connectError.value = error instanceof Error ? error.message : '服务器地址无效';
    return false;
  }

  const trimmedToken = rawToken.trim();
  if (!trimmedToken) {
    connectError.value = '请输入访问令牌';
    return false;
  }

  connecting.value = true;
  try {
    const api = new MemosApiClient(normalizedUrl, trimmedToken);
    const currentUser = await api.getCurrentUser();

    client.value = api;
    serverUrl.value = normalizedUrl;
    token.value = trimmedToken;
    user.value = currentUser;
    saveConfig({ serverUrl: normalizedUrl, token: trimmedToken, user: currentUser });

    if (!silent) {
      pushToast(`已连接到 ${currentUser.displayName || currentUser.username}`, 'success');
    }

    await Promise.all([fetchMemos(true), refreshStats()]);
    return true;
  } catch (error) {
    const message =
      error instanceof MemosApiError
        ? error.message
        : error instanceof Error
          ? error.message
          : '连接失败，请稍后重试';
    connectError.value = message;
    if (!silent) {
      pushToast(message, 'error');
    }
    return false;
  } finally {
    connecting.value = false;
    initialized.value = true;
  }
}

export function disconnect(): void {
  clearMediaCache();
  clearConfig();
  client.value = null;
  user.value = null;
  token.value = '';
  memos.value = [];
  nextPageToken.value = undefined;
  listError.value = '';
  connectError.value = '';
  section.value = 'all';
  search.value = '';
  selectedTag.value = '';
  selectedDate.value = '';
  tagCounts.value = {};
  activityDateCounts.value = {};
  normalCount.value = 0;
  pinnedCount.value = 0;
  archivedCount.value = 0;
  statsLoaded.value = false;
  closeLightbox();
  pushToast('已断开连接', 'info');
}

export async function refreshAll(): Promise<void> {
  if (!client.value) return;
  await Promise.all([fetchMemos(true), refreshStats()]);
  pushToast('已同步最新数据', 'success', 2000);
}

export async function refreshStats(): Promise<void> {
  const api = client.value;
  const currentUser = user.value;
  if (!api || !currentUser) return;

  const newTagCounts: Record<string, number> = {};
  const newDateCounts: Record<string, number> = {};
  let totalNormal = 0;
  let totalPinned = 0;
  let totalArchived = 0;

  try {
    const [statsRes, archivedRes] = await Promise.allSettled([
      currentUser.name ? api.getUserStats(currentUser.name) : Promise.reject(new Error('No user name')),
      api.listMemos({ pageSize: 200, state: 'ARCHIVED' }),
    ]);

    if (statsRes.status === 'fulfilled' && statsRes.value) {
      const stats = statsRes.value;
      const rawTags = stats.tagCounts ?? stats.tagCount ?? {};
      for (const [k, v] of Object.entries(rawTags)) {
        if (typeof v === 'number' && v > 0) {
          newTagCounts[k] = v;
        }
      }
      if (Array.isArray(stats.memoDisplayTimestamps)) {
        for (const ts of stats.memoDisplayTimestamps) {
          const key = toLocalDateKey(ts);
          if (key) {
            newDateCounts[key] = (newDateCounts[key] ?? 0) + 1;
          }
        }
        totalNormal = stats.memoDisplayTimestamps.length;
      } else if (typeof stats.totalMemoCount === 'number') {
        totalNormal = stats.totalMemoCount;
      }
      if (Array.isArray(stats.pinnedMemos)) {
        totalPinned = stats.pinnedMemos.length;
      }
    }

    // Fetch accurate pinned count if not provided by stats
    if (totalPinned === 0 || Object.keys(newDateCounts).length === 0) {
      const [pinnedRes, normalSampleRes] = await Promise.allSettled([
        api.listMemos({ pageSize: 200, state: 'NORMAL', filter: 'pinned == true' }),
        Object.keys(newDateCounts).length === 0
          ? api.listMemos({ pageSize: 200, state: 'NORMAL' })
          : Promise.resolve(null),
      ]);

      if (pinnedRes.status === 'fulfilled' && pinnedRes.value) {
        totalPinned = pinnedRes.value.memos.length;
      }
      if (normalSampleRes.status === 'fulfilled' && normalSampleRes.value) {
        const sample = normalSampleRes.value.memos;
        if (totalNormal === 0) {
          totalNormal = sample.length;
        }
        if (Object.keys(newDateCounts).length === 0) {
          for (const memo of sample) {
            const key = toLocalDateKey(getMemoTimestamp(memo));
            if (key) {
              newDateCounts[key] = (newDateCounts[key] ?? 0) + 1;
            }
          }
        }
        if (Object.keys(newTagCounts).length === 0) {
          for (const memo of sample) {
            for (const t of memo.tags ?? []) {
              newTagCounts[t] = (newTagCounts[t] ?? 0) + 1;
            }
          }
        }
      }
    }

    if (archivedRes.status === 'fulfilled' && archivedRes.value) {
      totalArchived = archivedRes.value.memos.length;
    }

    tagCounts.value = newTagCounts;
    activityDateCounts.value = newDateCounts;
    normalCount.value = totalNormal;
    pinnedCount.value = totalPinned;
    archivedCount.value = totalArchived;
    statsLoaded.value = true;
  } catch {
    // Non-fatal; workspace remains usable
  }
}

export async function fetchMemos(reset = true): Promise<void> {
  const api = client.value;
  if (!api) return;

  const currentSeq = ++fetchSeq;
  if (reset) {
    loading.value = true;
    listError.value = '';
  } else {
    loadingMore.value = true;
  }

  try {
    const state = section.value === 'archived' ? 'ARCHIVED' : 'NORMAL';
    const filter = buildMemoFilter({
      pinnedOnly: section.value === 'pinned',
      search: search.value,
      tag: selectedTag.value,
    });

    const targetPageSize = selectedDate.value ? 100 : PAGE_SIZE;

    const result = await api.listMemos({
      pageSize: targetPageSize,
      pageToken: reset ? undefined : nextPageToken.value,
      state,
      filter: filter || undefined,
    });

    if (currentSeq !== fetchSeq) return;

    let incoming = result.memos;
    // Defensive client-side match for section=pinned or archived if server omits state filter
    if (section.value === 'pinned') {
      incoming = incoming.filter((m) => m.pinned && m.state !== 'ARCHIVED');
    } else if (section.value === 'archived') {
      incoming = incoming.filter((m) => m.state === 'ARCHIVED');
    } else {
      incoming = incoming.filter((m) => m.state !== 'ARCHIVED');
    }

    if (selectedDate.value) {
      incoming = incoming.filter(
        (m) => toLocalDateKey(getMemoTimestamp(m)) === selectedDate.value
      );
    }

    if (reset) {
      memos.value = sortMemos(incoming);
    } else {
      const map = new Map<string, MemoItem>();
      for (const item of memos.value) map.set(item.name, item);
      for (const item of incoming) map.set(item.name, item);
      memos.value = sortMemos(Array.from(map.values()));
    }

    nextPageToken.value = result.nextPageToken;
  } catch (error) {
    if (currentSeq !== fetchSeq) return;
    const message = error instanceof Error ? error.message : '加载笔记失败';
    listError.value = message;
    if (error instanceof MemosApiError && error.status === 401) {
      pushToast('访问令牌已失效，请重新连接', 'error');
    }
  } finally {
    if (currentSeq === fetchSeq) {
      loading.value = false;
      loadingMore.value = false;
    }
  }
}

export async function createMemoWithAttachments(payload: {
  content: string;
  visibility: MemoVisibility;
  files: File[];
}): Promise<MemoItem> {
  const api = client.value;
  if (!api) throw new Error('尚未连接 Memos 实例');

  const uploadedAttachments: AttachmentItem[] = [];
  for (const file of payload.files) {
    const uploaded = await api.createAttachment(file);
    uploadedAttachments.push(uploaded);
  }

  const created = await api.createMemo({
    content: payload.content,
    visibility: payload.visibility,
    state: 'NORMAL',
  });

  if (uploadedAttachments.length > 0) {
    await api.setMemoAttachments(created.name, uploadedAttachments);
    created.attachments = uploadedAttachments;
  }

  if (section.value === 'all' && !selectedTag.value && !search.value.trim() && !selectedDate.value) {
    memos.value = sortMemos([created, ...memos.value]);
  } else if (section.value === 'all') {
    await fetchMemos(true);
  }

  void refreshStats();
  pushToast('笔记已发布', 'success', 2200);
  return created;
}

export async function updateMemoWithAttachments(payload: {
  memo: MemoItem;
  content: string;
  visibility: MemoVisibility;
  keptAttachments: AttachmentItem[];
  newFiles: File[];
  attachmentsChanged: boolean;
}): Promise<MemoItem> {
  const api = client.value;
  if (!api) throw new Error('尚未连接 Memos 实例');

  const uploaded: AttachmentItem[] = [];
  for (const file of payload.newFiles) {
    uploaded.push(await api.createAttachment(file));
  }

  const updated = await api.updateMemo(
    payload.memo.name,
    {
      content: payload.content,
      visibility: payload.visibility,
    },
    ['content', 'visibility']
  );

  const finalAttachments = [...payload.keptAttachments, ...uploaded];
  if (payload.attachmentsChanged || uploaded.length > 0) {
    await api.setMemoAttachments(payload.memo.name, finalAttachments);
    updated.attachments = finalAttachments;
  } else {
    updated.attachments = updated.attachments ?? payload.memo.attachments;
  }

  memos.value = sortMemos(
    memos.value.map((item) => (item.name === payload.memo.name ? updated : item))
  );

  void refreshStats();
  pushToast('已保存修改', 'success', 2000);
  return updated;
}

const taskSyncQueues = new Map<string, Promise<void>>();
const confirmedTaskContent = new Map<string, string>();

export function toggleMemoTask(
  memo: MemoItem,
  taskIndex: number,
  checked: boolean
): Promise<void> {
  const api = client.value;
  if (!api || memo.state === 'ARCHIVED') {
    return Promise.resolve();
  }

  const currentMemo = memos.value.find((item) => item.name === memo.name) ?? memo;
  const nextContent = toggleTaskAtIndex(currentMemo.content, taskIndex, checked);
  if (nextContent === null) {
    return Promise.resolve();
  }

  if (!confirmedTaskContent.has(memo.name)) {
    confirmedTaskContent.set(memo.name, currentMemo.content);
  }

  // Optimistic update so checkbox responds instantly
  memos.value = memos.value.map((item) =>
    item.name === memo.name ? { ...item, content: nextContent } : item
  );

  const prev = taskSyncQueues.get(memo.name) ?? Promise.resolve();
  const taskPromise = prev.then(async () => {
    try {
      const updated = await api.updateMemo(
        memo.name,
        { content: nextContent },
        ['content']
      );
      confirmedTaskContent.set(memo.name, updated.content ?? nextContent);
    } catch (error) {
      const rollbackContent = confirmedTaskContent.get(memo.name);
      if (rollbackContent !== undefined) {
        const latest = memos.value.find((item) => item.name === memo.name);
        if (latest && latest.content === nextContent) {
          memos.value = memos.value.map((item) =>
            item.name === memo.name ? { ...item, content: rollbackContent } : item
          );
        }
      }
      pushToast(
        error instanceof Error ? error.message : '更新待办失败，已还原状态',
        'error'
      );
    }
  });

  taskSyncQueues.set(memo.name, taskPromise);
  void taskPromise.finally(() => {
    if (taskSyncQueues.get(memo.name) === taskPromise) {
      taskSyncQueues.delete(memo.name);
      confirmedTaskContent.delete(memo.name);
    }
  });

  return taskPromise;
}

export async function togglePinMemo(memo: MemoItem): Promise<void> {
  const api = client.value;
  if (!api) return;

  const nextPinned = !memo.pinned;
  const updated = await api.updateMemo(memo.name, { pinned: nextPinned }, ['pinned']);

  if (section.value === 'pinned' && !nextPinned) {
    memos.value = memos.value.filter((item) => item.name !== memo.name);
  } else {
    memos.value = sortMemos(
      memos.value.map((item) =>
        item.name === memo.name ? { ...item, ...updated, pinned: nextPinned } : item
      )
    );
  }

  pinnedCount.value = Math.max(0, pinnedCount.value + (nextPinned ? 1 : -1));
  pushToast(nextPinned ? '已置顶' : '已取消置顶', 'success', 1800);
}

export async function archiveMemo(memo: MemoItem): Promise<void> {
  const api = client.value;
  if (!api) return;

  await api.updateMemo(memo.name, { state: 'ARCHIVED' }, ['state']);
  memos.value = memos.value.filter((item) => item.name !== memo.name);
  normalCount.value = Math.max(0, normalCount.value - 1);
  if (memo.pinned) {
    pinnedCount.value = Math.max(0, pinnedCount.value - 1);
  }
  archivedCount.value += 1;
  void refreshStats();
  pushToast('已归档笔记', 'success', 2200);
}

export async function restoreMemo(memo: MemoItem): Promise<void> {
  const api = client.value;
  if (!api) return;

  await api.updateMemo(memo.name, { state: 'NORMAL' }, ['state']);
  memos.value = memos.value.filter((item) => item.name !== memo.name);
  archivedCount.value = Math.max(0, archivedCount.value - 1);
  normalCount.value += 1;
  if (memo.pinned) {
    pinnedCount.value += 1;
  }
  void refreshStats();
  pushToast('已取消归档', 'success', 2200);
}

export async function deleteMemoPermanently(memo: MemoItem): Promise<void> {
  const api = client.value;
  if (!api) return;

  await api.deleteMemo(memo.name);
  memos.value = memos.value.filter((item) => item.name !== memo.name);
  if (memo.state === 'ARCHIVED') {
    archivedCount.value = Math.max(0, archivedCount.value - 1);
  } else {
    normalCount.value = Math.max(0, normalCount.value - 1);
    if (memo.pinned) {
      pinnedCount.value = Math.max(0, pinnedCount.value - 1);
    }
  }
  void refreshStats();
  pushToast('已永久删除笔记', 'success', 2200);
}

export function setSection(nextSection: SidebarSection, clearActiveFilters = false): void {
  const hadFilters = Boolean(search.value || selectedTag.value || selectedDate.value);
  if (clearActiveFilters) {
    search.value = '';
    selectedTag.value = '';
    selectedDate.value = '';
  }
  if (section.value === nextSection && !(clearActiveFilters && hadFilters)) {
    return;
  }
  section.value = nextSection;
  void fetchMemos(true);
}

export function setTag(tag: string): void {
  const normalized = tag.replace(/^#/, '');
  selectedTag.value = selectedTag.value === normalized ? '' : normalized;
  if (section.value === 'archived') {
    section.value = 'all';
  }
  void fetchMemos(true);
}

export function setSelectedDate(dateKey: string): void {
  selectedDate.value = selectedDate.value === dateKey ? '' : dateKey;
  if (section.value === 'archived') {
    section.value = 'all';
  }
  void fetchMemos(true);
}

export function setSearch(value: string): void {
  search.value = value;
  void fetchMemos(true);
}

export function clearFilters(): void {
  search.value = '';
  selectedTag.value = '';
  selectedDate.value = '';
  void fetchMemos(true);
}

export function openLightbox(attachments: AttachmentItem[], index: number): void {
  lightboxAttachments.value = attachments;
  lightboxIndex.value = index;
}

export function closeLightbox(): void {
  lightboxAttachments.value = [];
  lightboxIndex.value = -1;
}

export function setLightboxIndex(index: number): void {
  if (index >= 0 && index < lightboxAttachments.value.length) {
    lightboxIndex.value = index;
  }
}

export function useMemosStore() {
  const isConnected = computed(() => Boolean(client.value && user.value));
  const tagTree = computed(() => buildTagTree(tagCounts.value));
  const hasActiveFilters = computed(
    () => Boolean(search.value.trim() || selectedTag.value || selectedDate.value)
  );
  const totalTagsCount = computed(() => Object.keys(tagCounts.value).length);

  return {
    client,
    serverUrl,
    token,
    user,
    initialized,
    connecting,
    connectError,
    isConnected,
    memos,
    nextPageToken,
    loading,
    loadingMore,
    listError,
    section,
    search,
    selectedTag,
    selectedDate,
    hasActiveFilters,
    tagCounts,
    tagTree,
    totalTagsCount,
    activityDateCounts,
    normalCount,
    pinnedCount,
    archivedCount,
    statsLoaded,
    lightboxAttachments,
    lightboxIndex,
    bootstrapConnection,
    connect,
    disconnect,
    refreshAll,
    refreshStats,
    fetchMemos,
    createMemoWithAttachments,
    updateMemoWithAttachments,
    toggleMemoTask,
    togglePinMemo,
    archiveMemo,
    restoreMemo,
    deleteMemoPermanently,
    setSection,
    setTag,
    setSelectedDate,
    setSearch,
    clearFilters,
    openLightbox,
    closeLightbox,
    setLightboxIndex,
  };
}
