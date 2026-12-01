import type { TrayAction, WindowApi, WindowState } from './api';
import { on, invoke, send } from './lib';

export const windowApi = {
  openExternal: (url: string) => send('window:open-external', url),
  openUrlWindow: (url: string) => send('window:open-url-window', url),
  openChatMedia: (id: string) => send('window:open-chat-media', id),
  revealChatMedia: (id: string) => send('window:reveal-chat-media', id),
  chatMediaPath: (id: string) => invoke('window:chat-media-path', id) as Promise<string | null>,
  pickChatMedia: () =>
    invoke('window:pick-chat-media') as Promise<{ id: string; name: string } | null>,
  readChatMedia: (id: string) =>
    invoke('window:read-chat-media', id) as Promise<string | null>,
  minimize: () => send('window:minimize'),
  toggleMaximize: () => send('window:toggle-maximize'),
  close: () => send('window:close'),
  quit: () => send('window:quit'),
  getState: () => invoke('window:get-state'),
  onStateChange: (listener: (state: WindowState) => void) =>
    on<WindowState>('window:state', listener),
  onTrayAction: (listener: (action: TrayAction) => void) =>
    on<TrayAction>('window:tray-action', listener),
} satisfies WindowApi;








