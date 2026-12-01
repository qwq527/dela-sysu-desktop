import { create } from 'zustand';

export type PreviewItem = {
  id: string;
  name: string;
  kind: 'pdf' | 'image' | 'text' | 'url';
  src: string;
};

type PreviewPanelState = {
  tabs: PreviewItem[];
  activeId: string | null;
  nonce: number;
  collapsed: boolean;
  setCollapsed: (value: boolean) => void;
  open: (item: PreviewItem) => void;
  activate: (id: string) => void;
  close: (id: string) => void;
  refresh: () => void;
  closeAll: () => void;
  openUrl: (url: string) => void;
  navigate: (url: string) => void;
};

export const usePreviewPanel = create<PreviewPanelState>((set) => ({
  tabs: [],
  activeId: null,
  nonce: 0,
  collapsed: false,
  setCollapsed: (value) => set({ collapsed: value }),
  open: (item) =>
    set((state) => ({
      tabs: state.tabs.some((tab) => tab.id === item.id) ? state.tabs : [...state.tabs, item],
      activeId: item.id,
    })),
  activate: (id) => set({ activeId: id }),
  close: (id) =>
    set((state) => {
      const tabs = state.tabs.filter((tab) => tab.id !== id);
      return {
        tabs,
        activeId: state.activeId === id ? (tabs.at(-1)?.id ?? null) : state.activeId,
      };
    }),
  refresh: () => set((state) => ({ nonce: state.nonce + 1 })),
  closeAll: () => set({ tabs: [], activeId: null }),
  openUrl: (url) =>
    set((state) => {
      const id = 'url-' + Date.now();
      let name = url;
      try {
        name = new URL(url).host || url;
      } catch {
        // 输入到一半的地址先按原文显示。
      }
      return { tabs: [...state.tabs, { id, name, kind: 'url', src: url }], activeId: id };
    }),
  navigate: (url) =>
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === state.activeId
          ? { ...tab, src: url, name: (() => { try { return new URL(url).host || url; } catch { return url; } })() }
          : tab,
      ),
    })),
}));

const imageMime: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
};

const textExt = new Set([
  'txt', 'md', 'json', 'ts', 'tsx', 'js', 'jsx', 'css', 'html', 'py',
  'go', 'rs', 'java', 'c', 'cpp', 'h', 'yaml', 'yml', 'toml', 'sh',
  'ps1', 'log', 'csv',
]);

const decodeBase64 = (base64: string): Uint8Array => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
};

/** 打开聊天暂存文件到右侧预览栏；PDF/图片走 Blob，文本直接解码。 */
export async function openChatMediaInPanel(id: string, name: string): Promise<void> {
  const api = window.dela?.window as
    | { readChatMedia?: (id: string) => Promise<string | null> }
    | undefined;
  if (!api?.readChatMedia) return;
  const base64 = await api.readChatMedia(id);
  if (!base64) return;
  const extension = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';
  if (extension === 'pdf') {
    const bytes = decodeBase64(base64);
    const buffer = new ArrayBuffer(bytes.length);
    new Uint8Array(buffer).set(bytes);
    const src = URL.createObjectURL(new Blob([buffer], { type: 'application/pdf' }));
    usePreviewPanel.getState().open({ id, name, kind: 'pdf', src });
    return;
  }
  if (imageMime[extension]) {
    const bytes = decodeBase64(base64);
    const buffer = new ArrayBuffer(bytes.length);
    new Uint8Array(buffer).set(bytes);
    const src = URL.createObjectURL(new Blob([buffer], { type: imageMime[extension]! }));
    usePreviewPanel.getState().open({ id, name, kind: 'image', src });
    return;
  }
  if (textExt.has(extension)) {
    const text = new TextDecoder().decode(decodeBase64(base64));
    usePreviewPanel
      .getState()
      .open({ id, name, kind: 'text', src: `data:text/plain;charset=utf-8,${encodeURIComponent(text)}` });
  }
}




