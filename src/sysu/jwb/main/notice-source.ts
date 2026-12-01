// 教务部通知作为通知来源：抓取通知通告列表，标题与链接写入通知中心；已读只记在本地。
import { hostPorts } from '../../../core/ports';
import {
  publishNotificationState,
  registerNoticeSource,
  saveNotificationRefresh,
  type NoticeSource,
  upsertNotification,
} from '../../../modules/notifications';

const FEED = 'https://jwb.sysu.edu.cn/newscenter/notice';
const ACCOUNT = 'jwb';

const entities: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
};

function plain(value: string): string {
  return value
    .replace(/&[a-z#0-9]+;/gi, (entity) => entities[entity] ?? entity)
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchNotices(): Promise<
  Array<{ id: string; title: string; url: string; date: string }>
> {
  const response = await hostPorts().network.fetch(FEED);
  if (!response.ok) throw new Error(`教务部通知抓取失败：HTTP ${response.status}`);
  const html = new TextDecoder('utf-8').decode(await response.arrayBuffer());
  const items: Array<{ id: string; title: string; url: string; date: string }> = [];
  const pattern =
    /<time datetime="([^"]+)"[\s\S]*?<div class="title"><a href="([^"]+)"[^>]*>([^<]+)<\/a>/g;
  for (const match of html.matchAll(pattern)) {
    const date = match[1];
    const url = match[2];
    const title = match[3];
    if (!date || !url || !title) continue;
    items.push({
      id: `jwb:${url}`,
      title: plain(title),
      url: url.startsWith('http') ? url : new URL(url, FEED).toString(),
      date: new Date(date).toISOString(),
    });
  }
  return items;
}

const jwbNoticeSource: NoticeSource = {
  id: 'jwb',
  account: () => ACCOUNT,
  refresh: async () => {
    try {
      const items = await fetchNotices();
      for (const item of items)
        upsertNotification('jwb', ACCOUNT, item.id, item.title, '教务部通知通告', item.date, {
          url: item.url,
        });
      publishNotificationState();
      saveNotificationRefresh('jwb', ACCOUNT, null);
    } catch (error) {
      saveNotificationRefresh(
        'jwb',
        ACCOUNT,
        error instanceof Error ? error.message : String(error),
      );
      throw error;
    }
  },
  link: ({ url }) => (typeof url === 'string' ? { target: { url } } : null),
};

export function registerJwbNotices(): void {
  registerNoticeSource(jwbNoticeSource);
}


