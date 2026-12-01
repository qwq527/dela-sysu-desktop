// 待办到期提醒：截止前 30 分钟提醒一次，到期后再提醒一次；完成/删除后收起未读提醒。
import { getTodoState } from '../../todo';
import { todoTimeLabel, type TodoItem } from '../../todo/contract';
import {
  deleteNotifications,
  registerNoticeSource,
  storedNotifications,
  systemNotifyItem,
  upsertNotification,
  type NoticeSource,
} from './store';

const SOURCE = 'todo-reminder';
const ACCOUNT = 'todo';
const SOON_MS = 30 * 60_000;

const todoReminderSource: NoticeSource = {
  id: SOURCE,
  account: () => ACCOUNT,
  refresh: async () => {},
  link: ({ todoId }) =>
    typeof todoId === 'string' ? { target: { page: 'todo', todoId } } : null,
};

function dueOf(item: TodoItem): number | null {
  const time = item.time;
  if (!time) return null;
  if (time.kind === 'due') {
    const due = Date.parse(time.at);
    return Number.isNaN(due) ? null : due;
  }
  if (time.kind === 'span') {
    const due = Date.parse(time.end);
    return Number.isNaN(due) ? null : due;
  }
  const due = Date.parse(`${time.endDate}T23:59:59`);
  return Number.isNaN(due) ? null : due;
}

export function checkTodoDueReminders(now = Date.now()): void {
  const items = getTodoState().items.filter((item) => item.status === 'open');
  const existing = new Set(storedNotifications(SOURCE, ACCOUNT).map((notice) => notice.id));
  const desired = new Set<string>();
  for (const item of items) {
    const due = dueOf(item);
    if (due === null) continue;
    const bucket = due <= now ? 'due' : due - now <= SOON_MS ? 'soon' : null;
    if (!bucket) continue;
    const id = `${SOURCE}:${item.id}:${bucket}`;
    desired.add(id);
    if (existing.has(id)) continue;
    const title = bucket === 'due' ? `已到期：${item.title}` : `即将到期：${item.title}`;
    const body = `${todoTimeLabel(item.time)}`;
    upsertNotification(SOURCE, ACCOUNT, id, title, body, new Date(now).toISOString(), {
      todoId: item.id,
    });
    systemNotifyItem({ id, source: SOURCE, title, href: { todoId: item.id } });
  }
  const stale = storedNotifications(SOURCE, ACCOUNT)
    .map((notice) => notice.id)
    .filter((id) => !desired.has(id));
  if (stale.length) deleteNotifications(stale);
}

export function registerTodoDueReminders(): void {
  registerNoticeSource(todoReminderSource);
}



