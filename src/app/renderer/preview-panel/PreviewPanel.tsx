import { useEffect, useRef, useState } from 'react';
import {
  ChevronsRight,
  FileText,
  FolderOpen,
  Globe,
  ExternalLink,
  Maximize2,
  Minimize2,
  Plus,
  RotateCw,
  X,
} from 'lucide-react';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { usePreviewPanel, type PreviewItem } from './store';

const textOf = (src: string) => {
  const comma = src.indexOf(',');
  return comma >= 0 ? decodeURIComponent(src.slice(comma + 1)) : '';
};

const iconButton =
  'rounded-control p-1.5 text-ink-3 transition-colors hover:bg-hover hover:text-ink';

function PdfPreview({ name, url, nonce }: { name: string; url: string; nonce: number }) {
  const host = useRef<HTMLDivElement>(null);
  const [pageCount, setPageCount] = useState(0);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const pdf = await pdfjs.getDocument({ url }).promise;
      const container = host.current;
      if (!container) return;
      container.replaceChildren();
      setPageCount(pdf.numPages);
      for (let index = 1; index <= pdf.numPages; index += 1) {
        if (cancelled) return;
        const page = await pdf.getPage(index);
        const ratio = window.devicePixelRatio || 1;
        const viewport = page.getViewport({ scale: 1.4 * ratio });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = zoom * 100 + '%';
        canvas.style.height = 'auto';
        canvas.className = 'mb-3 block rounded-sm bg-white shadow-sm';
        const context = canvas.getContext('2d');
        if (!context) continue;
        await page.render({ canvas, canvasContext: context, viewport }).promise;
        if (cancelled) return;
        container.appendChild(canvas);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [url, zoom, nonce]);

  return (
    <div className="flex size-full flex-col gap-2">
      <div className="flex h-9 shrink-0 items-center gap-2 rounded-control border border-line bg-surface px-2">
        <span className="text-xs text-ink-3">{pageCount} 页</span>
        <div className="flex-1" />
        <button
          aria-label="缩小"
          className="rounded-control px-2 py-0.5 text-sm text-ink-2 hover:bg-hover hover:text-ink"
          onClick={() => setZoom((value) => Math.max(0.5, value - 0.15))}
          type="button"
        >
          −
        </button>
        <span className="w-10 text-center text-xs tabular-nums text-ink-2">
          {Math.round(zoom * 100)}%
        </span>
        <button
          aria-label="放大"
          className="rounded-control px-2 py-0.5 text-sm text-ink-2 hover:bg-hover hover:text-ink"
          onClick={() => setZoom((value) => Math.min(2.5, value + 0.15))}
          type="button"
        >
          +
        </button>
      </div>
      <div
        aria-label={name}
        className="min-h-0 flex-1 overflow-auto rounded-md border border-line bg-fill p-3"
        ref={host}
      />
    </div>
  );
}

function Body({ item, nonce }: { item: PreviewItem; nonce: number }) {
  if (item.kind === 'url') {
    return (
      <iframe
        className="size-full rounded-md border border-line bg-white"
        src={item.src}
        title={item.name}
      />
    );
  }
  if (item.kind === 'pdf') return <PdfPreview name={item.name} nonce={nonce} url={item.src} />;
  if (item.kind === 'image') {
    return (
      <div className="flex size-full items-center justify-center overflow-auto rounded-md bg-surface p-3">
        <img alt={item.name} className="max-h-full max-w-full rounded-sm object-contain" src={item.src} />
      </div>
    );
  }
  return (
    <pre className="size-full overflow-auto whitespace-pre-wrap rounded-md bg-surface p-4 font-mono text-xs leading-relaxed text-ink-2">
      {textOf(item.src)}
    </pre>
  );
}

/** 右侧预览栏：第一行标签，第二行路径与操作。 */
export function PreviewPanel() {
  const tabs = usePreviewPanel((state) => state.tabs);
  const activeId = usePreviewPanel((state) => state.activeId);
  const nonce = usePreviewPanel((state) => state.nonce);
  const activate = usePreviewPanel((state) => state.activate);
  const close = usePreviewPanel((state) => state.close);
  const refresh = usePreviewPanel((state) => state.refresh);
  const navigate = usePreviewPanel((state) => state.navigate);
  const [fullscreen, setFullscreen] = useState(false);
  const collapsed = usePreviewPanel((state) => state.collapsed);
  const setCollapsed = usePreviewPanel((state) => state.setCollapsed);
  const [path, setPath] = useState('');

  const active = tabs.find((tab) => tab.id === activeId) ?? null;

  useEffect(() => {
    let cancelled = false;
    if (!active) {
      setPath('');
      return;
    }
    const api = window.dela?.window as
      | { chatMediaPath?: (id: string) => Promise<string | null> }
      | undefined;
    void api?.chatMediaPath?.(active.id).then((value) => {
      if (!cancelled) setPath(value ?? '');
    });
    return () => {
      cancelled = true;
    };
  }, [active]);

  if (tabs.length === 0) return null;

  if (collapsed) return null;

  return (
    <aside
      className={`m-2 ml-0 flex min-h-0 shrink-0 flex-col overflow-hidden rounded-card border border-line bg-surface shadow-float ${
        fullscreen ? 'absolute inset-0 z-50 m-0 w-auto' : 'w-[min(34rem,44%)]'
      }`}
    >
      <header className="flex h-10 shrink-0 items-center gap-1 border-b border-line px-2">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => (
            <div
              className={`flex min-w-0 shrink-0 items-center gap-1 rounded-control px-2 py-1 text-xs ${
                tab.id === activeId ? 'bg-hover text-ink' : 'text-ink-3 hover:bg-hover'
              }`}
              key={tab.id}
            >
              <button
                className="flex min-w-0 items-center gap-1"
                onClick={() => activate(tab.id)}
                type="button"
              >
                {tab.kind === 'url' ? (
                  <Globe className="size-3.5 shrink-0" strokeWidth={1.8} />
                ) : (
                  <FileText className="size-3.5 shrink-0" strokeWidth={1.8} />
                )}
                <span className="max-w-32 truncate">{tab.name}</span>
              </button>
              <button
                aria-label={`关闭 ${tab.name}`}
                title={`关闭 ${tab.name}`}
                className="rounded p-0.5 text-ink-3 hover:text-ink"
                onClick={() => close(tab.id)}
                type="button"
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
        <button
          aria-label="新建网页标签"
          title="新建网页标签"
          className={iconButton}
          onClick={() => usePreviewPanel.getState().openUrl('')}
          type="button"
        >
          <Plus className="size-3.5" />
        </button>
        <button
          aria-label={fullscreen ? '退出全屏' : '全屏'}
          title={fullscreen ? '退出全屏' : '全屏'}
          className={iconButton}
          onClick={() => setFullscreen((value) => !value)}
          type="button"
        >
          {fullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
        </button>
        <button
          aria-label="收起侧边栏"
          title="收起侧边栏"
          className={iconButton}
          onClick={() => setCollapsed(true)}
          type="button"
        >
          <ChevronsRight className="size-3.5" />
        </button>
      </header>
      {active?.kind === 'url' ? (
        <form
          className="flex h-9 shrink-0 items-center gap-1 border-b border-line px-2"
          onSubmit={(event) => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get('url');
            if (typeof value === 'string' && value.trim()) navigate(value.trim());
          }}
        >
          <input
            aria-label="网址"
            className="min-w-0 flex-1 rounded-control border border-line bg-surface px-2 py-1 text-xs text-ink outline-none focus:border-accent"
            defaultValue={active.src}
            key={active.id + active.src}
            name="url"
            placeholder="输入网址后回车"
          />
          <button aria-label="刷新"
          title="刷新" className={iconButton} onClick={refresh} type="button">
            <RotateCw className="size-3.5" />
          </button>
          <button
            aria-label="在浏览器打开"
          title="在浏览器打开"
            className={iconButton}
            onClick={() => {
              const api = window.dela?.window as
                | { openExternal?: (url: string) => void }
                | undefined;
              if (active.src) api?.openExternal?.(active.src);
            }}
            type="button"
          >
            <ExternalLink className="size-3.5" />
          </button>
        </form>
      ) : (
        <div className="flex h-8 shrink-0 items-center gap-2 border-b border-line px-3">
          <span className="min-w-0 flex-1 truncate text-xs text-ink-3" title={path}>
            {path || active?.name || ''}
          </span>
          <button aria-label="刷新"
          title="刷新" className={iconButton} onClick={refresh} type="button">
            <RotateCw className="size-3.5" />
          </button>
          <button
            aria-label="显示文件位置"
          title="显示文件位置"
            className={iconButton}
            onClick={() => {
              const api = window.dela?.window as
                | { revealChatMedia?: (id: string) => void }
                | undefined;
              if (active) api?.revealChatMedia?.(active.id);
            }}
            type="button"
          >
            <FolderOpen className="size-3.5" />
          </button>
        </div>
      )}
      <div className="min-h-0 flex-1 bg-fill p-2">
        {active && <Body item={active} nonce={nonce} />}
      </div>
    </aside>
  );
}







