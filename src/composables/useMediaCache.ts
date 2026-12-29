import type { MemosApiClient } from '@/src/api/memos';
import type { AttachmentItem } from '@/src/types/memos';

const objectUrlCache = new Map<string, string>();
const inflightRequests = new Map<string, Promise<string>>();

function getCacheKey(client: MemosApiClient, attachment: AttachmentItem): string {
  return `${client.serverUrl}::${attachment.name}::${attachment.filename}`;
}

export function getCachedAttachmentUrl(
  client: MemosApiClient,
  attachment: AttachmentItem
): string | null {
  if (
    attachment.externalLink &&
    /^https?:\/\//i.test(attachment.externalLink) &&
    !attachment.externalLink.startsWith(client.serverUrl)
  ) {
    return attachment.externalLink;
  }
  return objectUrlCache.get(getCacheKey(client, attachment)) ?? null;
}

export async function resolveAttachmentUrl(
  client: MemosApiClient,
  attachment: AttachmentItem
): Promise<string> {
  if (
    attachment.externalLink &&
    /^https?:\/\//i.test(attachment.externalLink) &&
    !attachment.externalLink.startsWith(client.serverUrl)
  ) {
    return attachment.externalLink;
  }

  const key = getCacheKey(client, attachment);
  const cached = objectUrlCache.get(key);
  if (cached) return cached;

  const existingPromise = inflightRequests.get(key);
  if (existingPromise) return existingPromise;

  const promise = client
    .fetchAttachmentBlob(attachment)
    .then((blob) => {
      const url = URL.createObjectURL(blob);
      objectUrlCache.set(key, url);
      return url;
    })
    .finally(() => {
      inflightRequests.delete(key);
    });

  inflightRequests.set(key, promise);
  return promise;
}

export function clearMediaCache(): void {
  for (const url of objectUrlCache.values()) {
    URL.revokeObjectURL(url);
  }
  objectUrlCache.clear();
  inflightRequests.clear();
}
