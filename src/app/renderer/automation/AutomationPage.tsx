import { useMemo, useState, type ChangeEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Timer, Trash2 } from 'lucide-react';
import { agentClient } from '../../../modules/chat/view';
import { Button } from '../../../ui/button';
import { Input } from '../../../ui/input';
import { Switch } from '../../../ui/switch';
import { ErrorText } from '../../../ui/error-text';
import { showToast } from '../../../ui/toast';
import { errorMessage } from '../../../core/protocol/contract';

type AutomationTask = {
  id: string;
  prompt: string;
  intervalMinutes: number;
  enabled: boolean;
};

const tabs = ['all', 'enabled', 'ended'] as const;
type Tab = (typeof tabs)[number];

export function AutomationPage({
  activeSessionId,
  projectId,
}: {
  activeSessionId: string | null;
  projectId: string | null;
}) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);

  const list = useQuery({
    queryKey: ['agent', 'automation'],
    queryFn: () => agentClient['list-automation']({}),
    enabled: Boolean(window.dela),
  });
  const tasks = (list.data ?? []) as AutomationTask[];
  const runs = useQuery({
    queryKey: ['agent', 'background-tasks'],
    queryFn: () => agentClient['list-background-tasks']({}),
    enabled: Boolean(window.dela),
  });
  const finishedRuns = ((runs.data ?? []) as { id: string; label?: string; kind?: string; status: string; startedAt?: number }[]).filter(
    (run) => run.status !== 'running',
  );

  const visible = useMemo(
    () =>
      tasks.filter((task) => {
        if (tab === 'enabled' && !task.enabled) return false;
        if (tab === 'ended' && task.enabled) return false;
        return !query.trim() || task.prompt.includes(query.trim());
      }),
    [tasks, tab, query],
  );

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['agent', 'automation'] });

  const create = async () => {
    if (!activeSessionId || !prompt.trim()) return;
    setBusy(true);
    try {
      await agentClient['create-automation']({
        sessionId: activeSessionId,
        prompt: prompt.trim(),
        intervalMinutes: 1440,
      });
      setPrompt('');
      setCreating(false);
      refresh();
    } catch (cause) {
      showToast({ variant: 'error', title: '创建失败', description: errorMessage(cause) });
    }
    setBusy(false);
  };

  const composer = creating ? (
    <div className="rounded-card border border-line bg-surface p-4">
          <textarea
            aria-label="自动化指令"
            autoFocus
            className="h-28 w-full resize-none bg-transparent text-base text-ink outline-none"
            onChange={(event: ChangeEvent<HTMLTextAreaElement>) => setPrompt(event.target.value)}
            placeholder="告诉 Agent 每次要做什么，例如：检查训练进度并汇报异常"
            value={prompt}
          />
          <div className="flex items-center gap-3 border-t border-line pt-3 text-sm text-ink-2">
            <span>默认每天运行一次，创建后可在列表里停用</span>
            <div className="flex-1" />
            <Button onClick={() => setCreating(false)} variant="ghost">
              取消
            </Button>
            <Button disabled={busy || !prompt.trim() || !activeSessionId} onClick={() => void create()}>
              创建
            </Button>
          </div>
          {!activeSessionId && (
            <p className="pt-2 text-xs text-ink-3">先在某个对话里打开自动化，才能绑定定时任务。</p>
          )}
    </div>
  ) : null;

  return (
    <div className="mx-auto grid w-full max-w-4xl gap-6 px-8 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-ink">自动化任务</h1>
        <Button
          onClick={() => {
            void import('../navigation/view').then(({ useNavigationStore }) =>
              useNavigationStore.getState().newChat(projectId),
            );
          }}
        >
          + 新建
        </Button>
      </div>
      {composer}
      <div className="flex items-center gap-2">
        {tabs.map((id) => (
          <Button
            aria-pressed={tab === id}
            key={id}
            onClick={() => setTab(id)}
            size="sm"
            variant={tab === id ? 'secondary' : 'ghost'}
          >
            {{ all: '全部', enabled: '已开启', ended: '已结束' }[id]}
          </Button>
        ))}
      </div>
      <Input
        aria-label="搜索自动化任务"
        onChange={(event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value)}
        placeholder="搜索自动化任务"
        value={query}
      />
      {tab === 'ended' && finishedRuns.length > 0 && (
        <ul className="grid">
          {finishedRuns.map((run) => (
            <li className="flex items-start gap-3 border-b border-line py-4 last:border-0" key={run.id}>
              <Timer className="mt-0.5 size-4 shrink-0 text-ink-3" />
              <div className="grid min-w-0 flex-1 gap-1">
                <span className="truncate text-sm text-ink">{run.label ?? run.kind ?? '后台任务'}</span>
                <span className="text-xs text-ink-3">
                  {{ completed: '已完成', failed: '失败', stopped: '已停止' }[run.status as 'completed' | 'failed' | 'stopped'] ?? run.status} · 仅一次
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {visible.length === 0 ? (
        <p className="py-10 text-sm text-ink-3">还没有自动化任务。</p>
      ) : (
        <ul className="grid">
          {visible.map((task) => (
            <li className="flex items-start gap-3 border-b border-line py-4 last:border-0" key={task.id}>
              <Timer className="mt-0.5 size-4 shrink-0 text-ink-3" />
              <div className="grid min-w-0 flex-1 gap-1">
                <span className="truncate text-sm text-ink">{task.prompt}</span>
                <span className="text-xs text-ink-3">
                  {task.enabled ? '已开启' : '已结束'} · 每 {task.intervalMinutes} 分钟
                </span>
              </div>
              <Switch
                aria-label={`启用 ${task.prompt.slice(0, 12)}`}
                checked={task.enabled}
                onCheckedChange={(enabled: boolean) => {
                  void agentClient['set-automation-enabled']({ id: task.id, enabled }).then(refresh);
                }}
              />
              <Button
                aria-label="删除任务"
                onClick={() => {
                  void agentClient['delete-automation']({ id: task.id }).then(refresh);
                }}
                size="icon-sm"
                variant="ghost"
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {list.error && <ErrorText>{errorMessage(list.error)}</ErrorText>}
    </div>
  );
}












