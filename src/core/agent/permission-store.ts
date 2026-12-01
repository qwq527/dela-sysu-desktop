// 会话权限档位：只读 / 工作区 / 完全；只读通过禁用写入与命令工具实现。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hostPorts } from '../ports';

export type PermissionMode = 'readonly' | 'workspace' | 'full';

const modes = new Set<PermissionMode>(['readonly', 'workspace', 'full']);

function file(): string {
  const dir = hostPorts().paths.userData();
  mkdirSync(dir, { recursive: true });
  return join(dir, 'permission-modes.json');
}

function readAll(): Record<string, PermissionMode> {
  try {
    return JSON.parse(readFileSync(file(), 'utf8')) as Record<string, PermissionMode>;
  } catch {
    return {};
  }
}

export function permissionOf(sessionId: string): PermissionMode {
  const mode = readAll()[sessionId];
  return mode && modes.has(mode) ? mode : 'workspace';
}

export function setPermission(sessionId: string, mode: PermissionMode): void {
  if (!modes.has(mode)) throw new Error(`未知权限档位：${mode}`);
  const all = readAll();
  all[sessionId] = mode;
  writeFileSync(file(), JSON.stringify(all, null, 2));
}

export function disabledToolsFor(mode: PermissionMode): string[] {
  if (mode === 'readonly') return ['bash', 'edit', 'write'];
  return [];
}
