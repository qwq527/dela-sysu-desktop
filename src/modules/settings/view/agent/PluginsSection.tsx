import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, Trash2 } from 'lucide-react';
import { capabilitiesClient } from '../../../chat/view';
import { errorMessage } from '../../../../core/protocol/contract';
import { Button } from '../../../../ui/button';
import { Input } from '../../../../ui/input';
import { Switch } from '../../../../ui/switch';
import { showToast } from '../../../../ui/toast';
import { ErrorText } from '../../../../ui/error-text';
import { SectionHeader } from '../SectionHeader';
import { SettingsGroup } from '../SettingsGroup';

interface PluginView {
  id: string;
  name: string;
  version: string;
  description?: string;
  directory: string;
  enabled: boolean;
  kind?: 'dela' | 'dsh';
  error?: string;
}

export function PluginsSection() {
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: ['capabilities', 'plugins'],
    queryFn: () => capabilitiesClient.listPlugins(),
    enabled: Boolean(window.dela),
  });
  const plugins = (list.data ?? []) as PluginView[];
  const [path, setPath] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = (next?: PluginView[]) => {
    if (next) queryClient.setQueryData(['capabilities', 'plugins'], next);
    void queryClient.invalidateQueries({ queryKey: ['capabilities', 'plugins'] });
  };

  const run = async (operation: () => Promise<PluginView[]>) => {
    if (busy) return;
    setBusy(true);
    try {
      refresh(await operation());
    } catch (cause) {
      showToast({ variant: 'error', title: '插件操作失败', description: errorMessage(cause) });
    }
    setBusy(false);
  };

  return (
    <div className="grid gap-10">
      <SectionHeader title="插件" />
      <SettingsGroup>
        <div className="grid gap-3 py-3.5" data-setting-id="plugin-github">
          <h3 className="text-sm font-medium text-ink">从 GitHub 安装</h3>
          <p className="text-xs leading-relaxed text-ink-3">
            输入仓库地址（如 https://github.com/user/repo），自动下载并读取仓库里的 plugin.json。
          </p>
          <div className="flex items-center gap-2">
            <Input
              aria-label="GitHub 仓库地址"
              onChange={(event) => setGithubUrl(event.target.value)}
              placeholder="https://github.com/user/repo"
              value={githubUrl}
            />
            <Button
              disabled={busy || !githubUrl.trim()}
              onClick={() =>
                void run(() => capabilitiesClient.installPluginFromGitHub({ url: githubUrl.trim() }))
              }
              size="sm"
            >
              安装
            </Button>
          </div>
        </div>
      </SettingsGroup>      <SettingsGroup>
        <div className="grid gap-3 py-3.5" data-setting-id="plugin-install">
          <h3 className="text-sm font-medium text-ink">添加插件</h3>
          <p className="text-xs leading-relaxed text-ink-3">
            输入本地插件目录（内含 plugin.json）。插件以你的权限运行，只安装可信来源。
          </p>
          <div className="flex items-center gap-2">
            <Input
              aria-label="插件目录"
              onChange={(event) => setPath(event.target.value)}
              placeholder="例如 D:\\plugins\\my-plugin"
              value={path}
            />
            <Button
              disabled={busy || !path.trim()}
              onClick={() => void run(() => capabilitiesClient.installPlugin({ path: path.trim() }))}
              size="sm"
            >
              安装
            </Button>
          </div>
        </div>
      </SettingsGroup>

      {plugins.length === 0 ? (
        <SettingsGroup>
          <p className="py-3.5 text-sm text-ink-3">还没有安装插件。</p>
        </SettingsGroup>
      ) : (
        <SettingsGroup>
          <ul className="grid">
            {plugins.map((plugin) => (
              <li className="flex items-center gap-3 border-b py-3 last:border-0" key={plugin.id}>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-fill text-ink-2">
                  <Package className="size-4" />
                </span>
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <strong className="truncate text-sm">{plugin.name}</strong>
                    <span className="text-xs text-ink-3">v{plugin.version}</span>
                    {plugin.kind === 'dsh' && (
                      <span className="rounded-full border border-line px-1.5 py-0.5 text-xs text-ink-3">
                        DSH 资源包
                      </span>
                    )}
                  </div>
                  <span className="truncate text-xs text-ink-3">
                    {plugin.error ?? plugin.description ?? plugin.directory}
                  </span>
                </div>
                <Switch
                  aria-label={`启用 ${plugin.name}`}
                  checked={plugin.enabled}
                  disabled={busy || Boolean(plugin.error)}
                  onCheckedChange={(enabled) =>
                    void run(() =>
                      capabilitiesClient.setPluginEnabled({ id: plugin.id, enabled }),
                    )
                  }
                />
                <Button
                  aria-label={`删除 ${plugin.name}`}
                  disabled={busy}
                  onClick={() => void run(() => capabilitiesClient.removePlugin({ id: plugin.id }))}
                  size="icon-sm"
                  title="删除插件"
                  variant="ghost"
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        </SettingsGroup>
      )}
      {list.error && <ErrorText>{errorMessage(list.error)}</ErrorText>}
    </div>
  );
}


