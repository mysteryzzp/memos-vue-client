import type {
  AttachmentItem,
  ListMemosParams,
  ListMemosResponse,
  MemoItem,
  MemoState,
  MemoUser,
  MemoVisibility,
  UserStats,
} from '@/src/types/memos';

export class MemosApiError extends Error {
  status: number;
  isCorsOrNetwork: boolean;

  constructor(message: string, status = 0, isCorsOrNetwork = false) {
    super(message);
    this.name = 'MemosApiError';
    this.status = status;
    this.isCorsOrNetwork = isCorsOrNetwork;
  }
}

export function normalizeServerUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('请输入服务器地址');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('服务器地址格式不正确，请包含 https:// 或 http://');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('服务器地址仅支持 http:// 或 https:// 协议');
  }
  let pathname = parsed.pathname.replace(/\/+$/, '');
  if (pathname.endsWith('/api')) {
    pathname = pathname.slice(0, -4);
  }
  return `${parsed.origin}${pathname}`;
}

export function getResourcePath(name: string, fallbackPrefix: string): string {
  const cleaned = name.replace(/^\/+/, '');
  if (cleaned.startsWith(`${fallbackPrefix}/`)) {
    return cleaned;
  }
  return `${fallbackPrefix}/${cleaned}`;
}

function escapeCelString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function buildMemoFilter(options: {
  pinnedOnly?: boolean;
  search?: string;
  tag?: string;
}): string {
  const parts: string[] = [];

  if (options.pinnedOnly) {
    parts.push('pinned == true');
  }

  const trimmedSearch = options.search?.trim();
  if (trimmedSearch) {
    parts.push(`content.contains("${escapeCelString(trimmedSearch)}")`);
  }

  const trimmedTag = options.tag?.trim().replace(/^#/, '');
  if (trimmedTag) {
    parts.push(`"${escapeCelString(trimmedTag)}" in tags`);
  }

  return parts.join(' && ');
}

function parseErrorMessage(status: number, bodyText: string): string {
  if (status === 401) {
    return '访问令牌无效或已过期，请重新复制后再试。';
  }
  if (status === 403) {
    return '没有权限执行此操作，请检查当前访问令牌是否可用。';
  }
  if (status === 404) {
    return '未能连接上该地址，请确认地址无误且你的 Memos 为最新版本。';
  }
  try {
    const json = JSON.parse(bodyText) as { message?: string; error?: string };
    if (json.message) return json.message;
    if (json.error) return json.error;
  } catch {
    // ignore non-JSON body
  }
  if (bodyText.trim()) {
    return bodyText.trim().slice(0, 180);
  }
  return `操作未成功，请稍后再试（错误码 ${status}）`;
}

export class MemosApiClient {
  readonly serverUrl: string;
  readonly token: string;

  constructor(serverUrl: string, token: string) {
    this.serverUrl = normalizeServerUrl(serverUrl);
    this.token = token.trim();
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
    timeoutMs = 15000
  ): Promise<T> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);

    const headers = new Headers(init.headers);
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const url = `${this.serverUrl}${path.startsWith('/') ? path : `/${path}`}`;

    try {
      const response = await fetch(url, {
        ...init,
        headers,
        signal: controller.signal,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new MemosApiError(parseErrorMessage(response.status, text), response.status, false);
      }

      if (response.status === 204) {
        return undefined as T;
      }

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        return (await response.json()) as T;
      }
      const raw = await response.text();
      if (!raw.trim()) {
        return undefined as T;
      }
      return JSON.parse(raw) as T;
    } catch (error) {
      if (error instanceof MemosApiError) {
        throw error;
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new MemosApiError('请求超时，请检查服务器网络状态后重试。', 0, true);
      }
      throw new MemosApiError(
        '无法连接到你的 Memos，请检查地址是否正确、网络是否畅通，以及站点是否允许浏览器直接访问。',
        0,
        true
      );
    } finally {
      window.clearTimeout(timer);
    }
  }

  async getCurrentUser(): Promise<MemoUser> {
    const data = await this.request<{ user?: MemoUser } & MemoUser>('/api/auth/me', {
      method: 'GET',
    });
    const user = data?.user ?? data;
    if (!user || (!user.name && !user.username)) {
      throw new MemosApiError('未能读取到有效的当前用户信息。', 0, false);
    }
    return user;
  }

  async getUserStats(userName: string): Promise<UserStats> {
    const userPath = getResourcePath(userName, 'users');
    return await this.request<UserStats>(`/api/${userPath}/stats`, {
      method: 'GET',
    });
  }

  async listMemos(params: ListMemosParams = {}): Promise<ListMemosResponse> {
    const query = new URLSearchParams();
    if (params.pageSize) {
      query.set('pageSize', String(params.pageSize));
    }
    if (params.pageToken) {
      query.set('pageToken', params.pageToken);
    }
    if (params.state) {
      query.set('state', params.state);
    }
    if (params.filter) {
      query.set('filter', params.filter);
    }
    if (params.orderBy) {
      query.set('orderBy', params.orderBy);
    }

    const qs = query.toString();
    const data = await this.request<{ memos?: MemoItem[]; nextPageToken?: string }>(
      `/api/memos${qs ? `?${qs}` : ''}`,
      { method: 'GET' }
    );

    return {
      memos: Array.isArray(data?.memos) ? data.memos : [],
      nextPageToken: data?.nextPageToken || undefined,
    };
  }

  async createMemo(payload: {
    content: string;
    visibility: MemoVisibility;
    state?: MemoState;
  }): Promise<MemoItem> {
    return await this.request<MemoItem>('/api/memos', {
      method: 'POST',
      body: JSON.stringify({
        content: payload.content,
        visibility: payload.visibility,
        state: payload.state ?? 'NORMAL',
      }),
    });
  }

  async updateMemo(
    memoName: string,
    payload: Partial<Pick<MemoItem, 'content' | 'visibility' | 'pinned' | 'state'>>,
    updateMask: Array<'content' | 'visibility' | 'pinned' | 'state'>
  ): Promise<MemoItem> {
    const memoPath = getResourcePath(memoName, 'memos');
    const query = new URLSearchParams({ updateMask: updateMask.join(',') });
    return await this.request<MemoItem>(`/api/${memoPath}?${query.toString()}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async deleteMemo(memoName: string): Promise<void> {
    const memoPath = getResourcePath(memoName, 'memos');
    await this.request<void>(`/api/${memoPath}`, {
      method: 'DELETE',
    });
  }

  async createAttachment(file: File): Promise<AttachmentItem> {
    const base64 = await fileToBase64(file);
    return await this.request<AttachmentItem>('/api/attachments', {
      method: 'POST',
      body: JSON.stringify({
        filename: file.name,
        type: file.type || 'application/octet-stream',
        content: base64,
      }),
    });
  }

  async setMemoAttachments(memoName: string, attachments: AttachmentItem[]): Promise<void> {
    const memoPath = getResourcePath(memoName, 'memos');
    await this.request<void>(`/api/${memoPath}/attachments`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: memoPath,
        attachments: attachments.map((item) => ({
          name: getResourcePath(item.name, 'attachments'),
          filename: item.filename,
          type: item.type,
        })),
      }),
    });
  }

  async fetchAttachmentBlob(attachment: AttachmentItem): Promise<Blob> {
    const targetUrl = this.buildAttachmentUrl(attachment);
    const isExternal = Boolean(
      attachment.externalLink &&
        /^https?:\/\//i.test(attachment.externalLink) &&
        !attachment.externalLink.startsWith(this.serverUrl)
    );

    const headers = new Headers();
    if (!isExternal && this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }

    const response = await fetch(targetUrl, {
      method: 'GET',
      headers,
    });
    if (!response.ok) {
      throw new MemosApiError('附件暂时无法加载，请稍后重试。', response.status, false);
    }
    return await response.blob();
  }

  buildAttachmentUrl(attachment: AttachmentItem): string {
    if (attachment.externalLink && /^https?:\/\//i.test(attachment.externalLink)) {
      return attachment.externalLink;
    }
    const resourcePath = getResourcePath(attachment.name, 'attachments');
    const encodedFilename = encodeURIComponent(attachment.filename || 'file');
    return `${this.serverUrl}/file/${resourcePath}/${encodedFilename}`;
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error(`无法读取文件：${file.name}`));
    reader.readAsDataURL(file);
  });
}
