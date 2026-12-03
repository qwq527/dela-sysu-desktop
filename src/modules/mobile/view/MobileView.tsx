import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Copy, RefreshCw } from 'lucide-react';
import { createClient, errorMessage } from '../../../core/protocol/contract';
import { Button } from '../../../ui/button';
import { PanelHeader } from '../../../ui/panel-header';
import { showToast } from '../../../ui/toast';
import { mobileGatewayContract } from '../contract';

const client = createClient(mobileGatewayContract, window.dela?.bridge);

async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    showToast({ variant: 'success', title: '已复制', description: value });
  } catch (cause) {
    showToast({ variant: 'error', title: '复制失败', description: errorMessage(cause) });
  }
}

export function MobileView() {
  const status = useQuery({ queryKey: ['mobile', 'status'], queryFn: () => client.status() });
  const [starting, setStarting] = useState(false);

  const start = async () => {
    setStarting(true);
    try {
      await client.start();
      await status.refetch();
    } catch (cause) {
      showToast({ variant: 'error', title: '启动网关失败', description: errorMessage(cause) });
    }
    setStarting(false);
  };

  const data = status.data;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader>
        <strong className="text-sm">手机连接</strong>
        <Button className="ml-auto" disabled={starting} size="sm" onClick={() => void start()}>
          <RefreshCw className={starting ? 'animate-spin' : undefined} />
          重启网关
        </Button>
      </PanelHeader>
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          <p className="text-sm text-ink-2">
            手机和电脑连同一个 Wi-Fi，用 Dela App 扫码，或手动填写下面的地址与配对码。
          </p>
          <div className="flex items-center gap-2 text-sm">
            <span
              className={`size-2 rounded-full ${data?.running ? 'bg-success' : 'bg-danger'}`}
              aria-hidden
            />
            {data?.running ? '网关运行中' : '网关未运行'}
            {data?.error && <span className="text-danger">{data.error}</span>}
          </div>
          {data?.qr && (
            <img
              alt="手机配对二维码"
              className="size-60 self-center rounded-card border border-line bg-white p-2"
              src={data.qr}
            />
          )}
          <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-ink-3">网关地址</div>
                <div className="truncate text-sm">{data?.baseUrl ?? '—'}</div>
              </div>
              <Button
                aria-label="复制地址"
                disabled={!data?.baseUrl}
                size="sm"
                variant="ghost"
                onClick={() => void copy(data?.baseUrl ?? '')}
              >
                <Copy />
              </Button>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs text-ink-3">配对码</div>
                <div className="text-sm tracking-widest">{data?.code ?? '—'}</div>
              </div>
              <Button
                aria-label="复制配对码"
                disabled={!data?.code}
                size="sm"
                variant="ghost"
                onClick={() => void copy(data?.code ?? '')}
              >
                <Copy />
              </Button>
            </div>
          </div>
          <p className="text-xs text-ink-3">
            外网连接需要中继或 VPN；当前版本只支持同一局域网。更换网络后地址可能变化，回到本页重新扫码即可。
          </p>
        </div>
      </div>
    </div>
  );
}
