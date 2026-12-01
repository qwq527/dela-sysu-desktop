import type { ComponentProps } from 'react';
import { ArrowDown, ArrowUp, Pencil, Send, Trash2 } from 'lucide-react';
import { cn } from '../lib/cn';

function QueuedMessages({
  messages,
  onWithdraw,
  onEdit,
  onRemove,
  onMove,
  onSendNow,
  className,
  ...props
}: ComponentProps<'div'> & {
  messages: string[];
  onWithdraw?: () => void;
  onEdit?: (index: number) => void;
  onRemove?: (index: number) => void;
  onMove?: (index: number, direction: -1 | 1) => void;
  onSendNow?: (index: number) => void;
}) {
  const action =
    'flex h-6 shrink-0 items-center gap-1 rounded-chip px-1.5 text-xs text-ink-3 transition-colors hover:bg-hover hover:text-ink [&_svg]:size-3';
  return (
    <div
      aria-label="排队中的消息"
      className={cn(
        'mb-2 grid gap-1 rounded-card bg-surface px-3 py-1.5 text-sm leading-6 shadow-hairline',
        className,
      )}
      data-slot="queued-messages"
      role="status"
      {...props}
    >
      {messages.map((text, index) => (
        <div className="flex min-w-0 items-center gap-2" key={`${index}-${text}`}>
          <span aria-hidden className="shrink-0 text-xs tabular-nums text-ink-3">
            {index + 1}
          </span>
          <span className="min-w-0 flex-1 truncate text-ink-2" title={text}>
            {text}
          </span>
          {onEdit && (
            <button
              aria-label={`编辑第 ${index + 1} 条`}
              className={action}
              onClick={() => onEdit(index)}
              title="编辑"
              type="button"
            >
              <Pencil />
            </button>
          )}
          {onMove && index > 0 && (
            <button aria-label="上移" className={action} onClick={() => onMove(index, -1)} type="button">
              <ArrowUp />
            </button>
          )}
          {onMove && index < messages.length - 1 && (
            <button aria-label="下移" className={action} onClick={() => onMove(index, 1)} type="button">
              <ArrowDown />
            </button>
          )}
          {onSendNow && (
            <button
              aria-label={`立即发送第 ${index + 1} 条`}
              className={action}
              onClick={() => onSendNow(index)}
              title="停止当前回复并立即发送"
              type="button"
            >
              <Send />
            </button>
          )}
          {onRemove && (
            <button
              aria-label={`删除第 ${index + 1} 条`}
              className={action}
              onClick={() => onRemove(index)}
              title="删除"
              type="button"
            >
              <Trash2 />
            </button>
          )}
        </div>
      ))}
      {onWithdraw && (
        <button className={cn(action, 'justify-self-end')} onClick={onWithdraw} type="button">
          撤回全部
        </button>
      )}
    </div>
  );
}

export { QueuedMessages };

