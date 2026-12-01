// 从教务部通知正文里抽取“截止/报名/考试/选课”等日期，作为候选待办，不自动写入。
import { hostPorts } from '../../../core/ports';

const FEED = 'https://jwb.sysu.edu.cn/newscenter/notice';
const KEYWORDS = ['截止', '报名', '考试', '选课', '提交', '申请'];
const DATE = /(?:(\d{4})\s*[年\-/]\s*)?(\d{1,2})\s*[月\-/]\s*(\d{1,2})\s*日?/g;

export interface DeadlineCandidate {
  id: string;
  title: string;
  due: string;
  url: string;
  evidence: string;
}

async function fetchText(url: string): Promise<string> {
  const response = await hostPorts().network.fetch(url);
  if (!response.ok) throw new Error(`抓取失败：HTTP ${response.status}`);
  const html = new TextDecoder('utf-8').decode(await response.arrayBuffer());
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function recentNotices(): Promise<Array<{ title: string; url: string }>> {
  const response = await hostPorts().network.fetch(FEED);
  if (!response.ok) throw new Error(`教务部通知抓取失败：HTTP ${response.status}`);
  const html = new TextDecoder('utf-8').decode(await response.arrayBuffer());
  const pattern =
    /<div class="title"><a href="([^"]+)"[^>]*>([^<]+)<\/a>/g;
  const notices: Array<{ title: string; url: string }> = [];
  for (const match of html.matchAll(pattern)) {
    const url = match[1];
    const title = match[2];
    if (!url || !title) continue;
    notices.push({
      title,
      url: url.startsWith('http') ? url : new URL(url, FEED).toString(),
    });
    if (notices.length >= 5) break;
  }
  return notices;
}

function atEndOfDay(year: number, month: number, day: number): string {
  return new Date(year, month - 1, day, 23, 59, 0).toISOString();
}

export async function extractDeadlines(): Promise<DeadlineCandidate[]> {
  const candidates: DeadlineCandidate[] = [];
  const notices = await recentNotices();
  for (const notice of notices) {
    let text: string;
    try {
      text = await fetchText(notice.url);
    } catch (error) {
      continue;
    }
    for (const keyword of KEYWORDS) {
      let index = text.indexOf(keyword);
      while (index >= 0) {
        const windowText = text.slice(index, index + 180);
        for (const date of windowText.matchAll(DATE)) {
          const year = Number(date[1] ?? new Date().getFullYear());
          const month = Number(date[2]);
          const day = Number(date[3]);
          if (month < 1 || month > 12 || day < 1 || day > 31) continue;
          candidates.push({
            id: `${notice.url}#${year}-${month}-${day}`,
            title: notice.title.slice(0, 80),
            due: atEndOfDay(year, month, day),
            url: notice.url,
            evidence: windowText.trim().slice(0, 120),
          });
        }
        index = text.indexOf(keyword, index + keyword.length);
      }
    }
  }
  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    if (seen.has(candidate.id)) return false;
    seen.add(candidate.id);
    return true;
  });
}







