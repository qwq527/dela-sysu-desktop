import { useState } from 'react';
import { Button } from '../../../ui/button';
import { useDismissOnOutsidePointer } from '../../../ui/hooks/use-dismiss-on-outside-pointer';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '../../../ui/hover-card';
import { Archive, Cloud, Folder, LoaderCircle, Pin, PinOff } from 'lucide-react';
import type { RunStatus } from '../../../core/protocol/agent';
import { cn } from '../../../ui/lib/cn';
import { useSessionRunStatus, updateSession, agentClient, refreshSessionLists } from '../../../modules/chat/view';
import { showToast } from '../../../ui/toast';
import { navSubRow, rowActions } from './nav-styles';
import { errorMessage } from '../../../core/protocol/contract';
import { Dialog, DialogContent, DialogFooter, DialogTitle } from '../../../ui/dialog';
import { Input } from '../../../ui/input';

export interface NavSessionSummary {
  id: string;
  title: string;
  updatedAt: string;
  pinned?: boolean;
}
export type SessionRunBadge = RunStatus | null;
const badgeVisual: Record<RunStatus, { className: string; label: string }> = {
  pending: { className: 'bg-accent animate-pulse', label: '等待运行' },
  running: { className: 'bg-accent animate-pulse', label: '运行中' },
  waiting_input: { className: 'bg-warning', label: '等待输入' },
  completed: { className: 'bg-success', label: '已完成' },
  failed: { className: 'bg-danger', label: '运行失败' },
  stopped: { className: 'bg-ink-3', label: '已停止' },
  interrupted: { className: 'bg-danger', label: '异常中断' },
};
export function SessionRow({
  session,
  projectName,
  remoteId = null,
  active = false,
  onOpen,
  onDelete,
}: {
  session: NavSessionSummary;
  projectName?: string;
  remoteId?: string | null;
  badge?: SessionRunBadge;
  active?: boolean;
  onOpen: (id: string) => void;
  onDelete?: (id: string) => void | Promise<void>;
}) {
  const ProjectIcon = remoteId ? Cloud : Folder;
  const title = session.title || '新对话';
  const badge = useSessionRunStatus(session.id);
  const visual = badge === null ? null : badgeVisual[badge];
  const [busy, setBusy] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameText, setRenameText] = useState(session.title);
  const [confirming, setConfirming] = useState(false);
  useDismissOnOutsidePointer(confirming, '[data-archive-confirm]', () => setConfirming(false), {
    escape: true,
  });
  const change = async (archive: boolean) => {
    if (busy) return;
    if (archive && !confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    setBusy(true);
    try {
      if (archive) {
        if (onDelete) await onDelete(session.id);
      } else await updateSession(session.id, { pinned: !session.pinned });
    } catch (cause) {
      showToast({ variant: 'error', title: '会话操作失败', description: errorMessage(cause) });
    }
    setBusy(false);
  };
  return (
    <div className={navSubRow(active)}>
      <HoverCard>
        <HoverCardTrigger asChild>
          <button
            aria-current={active ? 'page' : undefined}
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
            onClick={() => onOpen(session.id)}
            onDoubleClick={(event) => {
              event.preventDefault();
              setRenameText(session.title);
              setRenameOpen(true);
            }}
            type="button"
          >
            {badge === 'pending' || badge === 'running' ? (
              <LoaderCircle
                aria-label={visual?.label ?? '运行中'}
                className="size-3.5 shrink-0 animate-spin text-ink-3"
              />
            ) : (
              visual && (
                <span
                  role="img"
                  aria-label={visual.label}
                  className={cn('size-1.5 shrink-0 rounded-full', visual.className)}
                />
              )
            )}
            <span className={cn('sidebar-title min-w-0 flex-1 text-sm', active && 'font-medium')}>
              {title}
            </span>
            {session.pinned && <Pin className="size-3 shrink-0 text-ink-3" aria-label="已置顶" />}
          </button>
        </HoverCardTrigger>
        <HoverCardContent align="start" className="max-w-80" side="right" sideOffset={8}>
          <span className="break-words font-medium">{title}</span>
          <span className="flex items-center gap-1.5 text-ink-3">
            <ProjectIcon className="size-3.5" aria-hidden="true" />
            {projectName ?? '随聊'}
            {visual && ` · ${visual.label}`}
          </span>
        </HoverCardContent>
      </HoverCard>
      {confirming ? (
        <Button
          data-archive-confirm=""
          size="sm"
          variant="destructive"
          className="h-6 px-2 text-xs"
          disabled={busy}
          onBlur={() => setConfirming(false)}
          onClick={() => void change(true)}
        >
          确认归档
        </Button>
      ) : (
        <div className={cn(rowActions, active ? 'bg-selected' : 'bg-hover')}>
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={busy}
            aria-label={`${session.pinned ? '取消置顶' : '置顶'} ${title}`}
            title={session.pinned ? '取消置顶' : '置顶'}

            onClick={() => void change(false)}
          >
            {session.pinned ? <PinOff /> : <Pin />}
          </Button>
          {onDelete && (
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={busy}
              aria-label={`归档 ${title}`}
              title="归档对话"

              onClick={() => void change(true)}
            >
              <Archive />
            </Button>
          )}
        </div>
      )}
      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent size="sm">
          <DialogTitle>重命名会话</DialogTitle>
          <Input
            aria-label="会话名称"
            className="my-4"
            maxLength={60}
            onChange={(event) => setRenameText(event.target.value)}
            value={renameText}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameOpen(false)}>
              取消
            </Button>
            <Button
              disabled={!renameText.trim() || busy}
              onClick={() => {
                void (async () => {
                  setBusy(true);
                  try {
                    await agentClient['rename-session']({
                      sessionId: session.id,
                      title: renameText.trim(),
                    });
                    await refreshSessionLists();
                    setRenameOpen(false);
                  } catch (cause) {
                    showToast({
                      variant: 'error',
                      title: '重命名失败',
                      description: errorMessage(cause),
                    });
                  }
                  setBusy(false);
                })();
              }}
            >
              重命名
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>    </div>
  );
}



