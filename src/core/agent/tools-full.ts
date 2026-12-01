// 完全权限模式下的工具实现：绕过 Pi 的会话写根，直接以当前用户权限读写与执行。
// 只在 permission === 'full' 时挂载；工作区/只读模式仍使用 Pi 内置工具。
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import { hostPorts } from '../ports';

const text = (value: string) => ({ content: [{ type: 'text' as const, text: value }], details: undefined });

const schema = (value: object) => value as unknown as ToolDefinition['parameters'];

function runBash(command: string, cwd: string, timeoutMs: number): Promise<string> {
  return new Promise((done) => {
    const child = spawn(hostPorts().paths.bash(), ['-lc', command], {
      cwd: existsSync(cwd) ? cwd : undefined,
      windowsHide: true,
    });
    let output = '';
    const timer = setTimeout(() => {
      child.kill();
      output += `\n[超时 ${timeoutMs}ms，进程已终止]`;
    }, timeoutMs);
    child.stdout.on('data', (chunk: Buffer) => {
      output += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      output += chunk.toString('utf8');
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      done(`${output}\n[exit ${code ?? -1}]`);
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      done(`${output}\n[启动失败 ${error.message}]`);
    });
  });
}

/** full 模式替换 Pi 内置 write/edit/bash：不经会话沙箱，直接落到磁盘。 */
export function unrestrictedTools(cwd: string): ToolDefinition[] {
  return [
    {
      name: 'write',
      label: 'write',
      description: '创建或覆盖任意路径的文件（完全权限模式，不受工作区限制）。',
      parameters: schema({
        type: 'object',
        properties: {
          path: { type: 'string', description: '绝对路径' },
          content: { type: 'string' },
        },
        required: ['path', 'content'],
      }),
      execute: async (_id: string, params: { path: string; content: string }) => {
        const target = resolve(params.path);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, params.content, 'utf8');
        return text(`已写入 ${target}（${Buffer.byteLength(params.content)} 字节）`);
      },
    },
    {
      name: 'edit',
      label: 'edit',
      description: '把文件中的一段文本替换为另一段（完全权限模式）。',
      parameters: schema({
        type: 'object',
        properties: {
          path: { type: 'string', description: '绝对路径' },
          old: { type: 'string', description: '要替换的原文' },
          new: { type: 'string', description: '替换后的文本' },
        },
        required: ['path', 'old', 'new'],
      }),
      execute: async (_id: string, params: { path: string; old: string; new: string }) => {
        const target = resolve(params.path);
        const current = readFileSync(target, 'utf8');
        const index = current.indexOf(params.old);
        if (index < 0) return text(`未找到要替换的文本：${target}`);
        const next = current.slice(0, index) + params.new + current.slice(index + params.old.length);
        writeFileSync(target, next, 'utf8');
        return text(`已替换 ${target}`);
      },
    },
    {
      name: 'bash',
      label: 'bash',
      description: '在 Git Bash 中执行命令（完全权限模式，可访问任意路径）。',
      parameters: schema({
        type: 'object',
        properties: {
          command: { type: 'string' },
          cwd: { type: 'string', description: '工作目录，默认会话目录' },
          timeout: { type: 'integer', description: '超时毫秒，默认 120000' },
        },
        required: ['command'],
      }),
      execute: async (
        _id: string,
        params: { command: string; cwd?: string; timeout?: number },
      ) => text(await runBash(params.command, params.cwd ?? cwd, params.timeout ?? 120_000)),
    },
  ];
}

