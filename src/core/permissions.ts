// 权限档位：纯判定，不依赖 Electron；工具层在真正执行前调用 decidePermission。
import { isAbsolute, relative, resolve } from 'node:path';

export type PermissionMode = 'readonly' | 'workspace' | 'full';

export interface PermissionRequest {
  /** 工具名，例如 read / write / edit / bash / apply_patch。 */
  tool: string;
  /** 工具将要写入或读取的绝对路径（可选）。 */
  paths?: string[];
  /** 当前会话的工作区根目录；没有项目时为 null。 */
  workspaceRoot?: string | null;
}

export interface PermissionDecision {
  allowed: boolean;
  reason?: string;
}

const mutatingTools = new Set([
  'write',
  'edit',
  'apply_patch',
  'multi_edit',
  'delete',
  'move',
  'rename',
  'mkdir',
  'bash',
  'terminal',
  'run_command',
]);

export function isMutatingTool(tool: string): boolean {
  return mutatingTools.has(tool);
}

function withinWorkspace(path: string, root: string): boolean {
  const target = resolve(path);
  const base = resolve(root);
  const rel = relative(base, target);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

export function decidePermission(
  mode: PermissionMode,
  request: PermissionRequest,
): PermissionDecision {
  if (mode === 'full') return { allowed: true };

  if (mode === 'readonly') {
    if (!isMutatingTool(request.tool)) return { allowed: true };
    return { allowed: false, reason: '只读模式不允许写文件或执行命令' };
  }

  // workspace：写操作必须落在工作区内；没有工作区时等同于只读。
  if (!request.workspaceRoot) {
    if (!isMutatingTool(request.tool)) return { allowed: true };
    return { allowed: false, reason: '当前会话没有工作区，不能写入' };
  }
  if (!request.paths || request.paths.length === 0) {
    if (!isMutatingTool(request.tool)) return { allowed: true };
    return { allowed: false, reason: '写操作缺少目标路径，已拒绝' };
  }
  const outside = request.paths.find((path) => !withinWorkspace(path, request.workspaceRoot!));
  if (outside) {
    return { allowed: false, reason: `路径不在工作区内：${outside}` };
  }
  return { allowed: true };
}
