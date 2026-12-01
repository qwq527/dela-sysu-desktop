import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { createClient } from '../../../core/protocol/contract';
import { todoContract } from '../../../modules/todo/contract';
import { jwbContract } from '../../jwb/contract';
import { Button } from '../../../ui/button';
import { Card } from '../../../ui/card';
import { campusServices } from './services';

const categories = ['校园', '课程', '学习'] as const;

const jwbClient = createClient(jwbContract, window.dela?.bridge);
const todoClient = createClient(todoContract, window.dela?.bridge);

type Candidate = {
  id: string;
  title: string;
  due: string;
  url: string;
  evidence: string;
};

export function CampusView() {
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const extract = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const list = await jwbClient.deadlines!();
      setCandidates(list);
      setSelected(new Set(list.map((item) => item.id)));
      if (!list.length) setMessage('最近通知里没有识别到截止日期。');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
    setBusy(false);
  };

  const create = async () => {
    if (!candidates) return;
    setBusy(true);
    try {
      let created = 0;
      for (const item of candidates) {
        if (!selected.has(item.id)) continue;
        await todoClient.save!({
          title: item.title,
          notes: `${item.evidence}\n${item.url}`,
          time: { kind: 'due', at: item.due },
          completed: false,
        });
        created += 1;
      }
      setMessage(`已创建 ${created} 条待办。`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
    setBusy(false);
  };

  return (
    <div className="mx-auto h-full w-full max-w-5xl overflow-y-auto px-6 py-6 max-md:px-4">
      <header className="mb-8 space-y-2">
        <h1 className="text-xl font-semibold">中大校园</h1>
        <p className="text-sm text-ink-3">校园和教学平台在默认浏览器打开，账号登录由各平台处理。</p>
      </header>
      <div className="space-y-12 pb-10">
        <section className="space-y-3 pt-2" aria-label="教务通知截止日期">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">教务通知截止日期</h2>
            <Button disabled={busy} onClick={() => void extract()} size="sm" variant="outline">
              {busy ? '处理中…' : '提取候选'}
            </Button>
          </div>
          <p className="text-xs text-ink-3">
            从教务部最近通知里识别“截止/报名/考试/选课”等日期，确认后再写入待办。
          </p>
          {message && <p className="text-xs text-ink-2">{message}</p>}
          {candidates && candidates.length > 0 && (
            <div className="space-y-2">
              {candidates.map((item) => (
                <Card key={item.id} variant="surface" className="flex items-start gap-3">
                  <input
                    aria-label={`选择 ${item.title}`}
                    checked={selected.has(item.id)}
                    className="mt-1"
                    onChange={(event) =>
                      setSelected((current) => {
                        const next = new Set(current);
                        if (event.target.checked) next.add(item.id);
                        else next.delete(item.id);
                        return next;
                      })
                    }
                    type="checkbox"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="truncate text-sm font-medium">{item.title}</h3>
                    <p className="text-xs text-ink-3">
                      {new Date(item.due).toLocaleString('zh-CN', {
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {' · '}
                      {item.evidence}
                    </p>
                  </div>
                  <Button
                    aria-label={`打开原文 ${item.title}`}
                    onClick={() => {
                      const win = window.dela?.window.openUrlWindow;
                      const open = window.dela?.window.openExternal;
                      if (win) win(item.url);
                      else if (open) open(item.url);
                      else window.open(item.url);
                    }}
                    size="icon-sm"
                    variant="ghost"
                  >
                    <ExternalLink className="size-4" />
                  </Button>
                </Card>
              ))}
              <Button disabled={busy || selected.size === 0} onClick={() => void create()}>
                加入待办（{selected.size}）
              </Button>
            </div>
          )}
        </section>

        {categories.map((category) => (
          <section key={category} className="space-y-3 pt-2" aria-label={category}>
            <h2 className="mb-2 text-sm font-semibold">{category}</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {campusServices
                .filter((service) => service.category === category)
                .map((service) => (
                  <Card key={service.id} variant="surface" className="flex items-start gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-sm font-medium">{service.name}</h3>
                      <p className="text-xs text-ink-3">{service.description}</p>
                    </div>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`在浏览器打开${service.name}`}
                      onClick={() => {
                        const win = window.dela?.window.openUrlWindow;
                        const open = window.dela?.window.openExternal;
                        if (win) win(service.url);
                        else if (open) open(service.url);
                        else window.open(service.url);
                      }}
                    >
                      <ExternalLink className="size-4" />
                    </Button>
                  </Card>
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}


