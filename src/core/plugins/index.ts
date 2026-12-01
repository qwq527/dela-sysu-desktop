// 插件：userData/plugins/<id>/plugin.json 是唯一入口；本模块只负责清单解析、安装与启停状态。
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { z } from 'zod';
import { hostPorts } from '../ports';

export const pluginManifestSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9][a-z0-9-]*$/),
  name: z.string().min(1).max(120),
  version: z.string().min(1).max(40),
  description: z.string().max(500).optional(),
  author: z.string().max(120).optional(),
  /** 来源格式：Dela 原生或 DSH 资源包（后者不执行代码）。 */
  kind: z.enum(['dela', 'dsh']).optional(),
  /** 相对插件根目录的 Skills 目录（含 SKILL.md）。 */
  skills: z.array(z.string()).optional(),
  /** 与 ~/.dela/mcp.json 的条目同构。 */
  mcpServers: z.record(z.string(), z.record(z.string(), z.unknown())).optional(),
  commands: z
    .array(z.object({ name: z.string().min(1).max(80), prompt: z.string().min(1).max(2000) }))
    .optional(),
});

export type PluginManifest = z.infer<typeof pluginManifestSchema>;

export interface PluginView extends PluginManifest {
  directory: string;
  enabled: boolean;
  error?: string;
}

function root(): string {
  const dir = join(hostPorts().paths.userData(), 'plugins');
  mkdirSync(dir, { recursive: true });
  return dir;
}

function statePath(): string {
  return join(hostPorts().paths.userData(), 'plugin-state.json');
}

function readState(): Record<string, boolean> {
  try {
    return JSON.parse(readFileSync(statePath(), 'utf8')) as Record<string, boolean>;
  } catch {
    return {};
  }
}

function writeState(state: Record<string, boolean>): void {
  writeFileSync(statePath(), JSON.stringify(state, null, 2));
}

function normalizeId(value: string): string {
  const id = value
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return id.slice(0, 64) || 'plugin';
}

/** 原生 plugin.json 优先；缺失时把 dsh-plugin.json 当资源包清单，不加载其代码。 */
export function readPluginManifest(directory: string): PluginManifest {
  const native = join(directory, 'plugin.json');
  if (existsSync(native)) {
    return pluginManifestSchema.parse(JSON.parse(readFileSync(native, 'utf8')));
  }
  const dsh = join(directory, 'dsh-plugin.json');
  if (!existsSync(dsh)) throw new Error('缺少 plugin.json 或 dsh-plugin.json');
  const raw = JSON.parse(readFileSync(dsh, 'utf8')) as Record<string, unknown>;
  const name =
    typeof raw.name === 'string'
      ? raw.name
      : typeof raw.displayName === 'string'
        ? raw.displayName
        : normalizeId(basename(directory));
  const skills = existsSync(join(directory, 'skills')) ? ['skills'] : undefined;
  return pluginManifestSchema.parse({
    id: normalizeId(basename(directory).replace(/-(main|master)$/, '')),
    name,
    version: typeof raw.version === 'string' ? raw.version : '0.0.0',
    description:
      typeof raw.description === 'string'
        ? raw.description
        : 'DSH 插件资源包（Dela 只读取资源，不执行其代码）',
    kind: 'dsh',
    ...(skills ? { skills } : {}),
  });
}

export function listPlugins(): PluginView[] {
  const state = readState();
  return readdirSync(root(), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const directory = join(root(), entry.name);
      try {
        const manifest = readPluginManifest(directory);
        return { ...manifest, directory, enabled: state[manifest.id] ?? true };
      } catch (error) {
        return {
          id: entry.name,
          name: entry.name,
          version: '0.0.0',
          directory,
          enabled: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'zh'));
}

function materializeSkills(manifest: PluginManifest, directory: string): void {
  const base = join(hostPorts().paths.userData(), 'skills');
  mkdirSync(base, { recursive: true });
  const copied: string[] = [];
  for (const relative of manifest.skills ?? []) {
    const root = join(directory, relative);
    if (!existsSync(root)) continue;
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const target = join(base, entry.name);
      if (existsSync(join(target, 'SKILL.md'))) continue;
      cpSync(join(root, entry.name), target, { recursive: true });
      copied.push(entry.name);
    }
  }
  writeFileSync(join(directory, '.materialized.json'), JSON.stringify(copied));
}
export function installPlugin(sourceDirectory: string): PluginView {
  const manifest = readPluginManifest(sourceDirectory);
  const directory = join(root(), manifest.id);
  if (existsSync(directory)) throw new Error(`插件 ${manifest.id} 已安装`);
  cpSync(sourceDirectory, directory, { recursive: true });
  materializeSkills(manifest, directory);
  const state = readState();
  state[manifest.id] = true;
  writeState(state);
  return { ...manifest, directory, enabled: true };
}

export function removePlugin(id: string): void {
  const directory = join(root(), id);
  if (!existsSync(directory)) return;
  const record = join(directory, '.materialized.json');
  if (existsSync(record)) {
    try {
      const names = JSON.parse(readFileSync(record, 'utf8')) as string[];
      const base = join(hostPorts().paths.userData(), 'skills');
      for (const name of names) {
        if (typeof name === 'string' && /^[a-z0-9._-]+$/i.test(name))
          rmSync(join(base, name), { recursive: true, force: true });
      }
    } catch {}
  }
  rmSync(directory, { recursive: true, force: true });
  const state = readState();
  delete state[id];
  writeState(state);
}

export function setPluginEnabled(id: string, enabled: boolean): PluginView[] {
  if (enabled) {
    try {
      const directory = join(root(), id);
      materializeSkills(readPluginManifest(directory), directory);
    } catch {}
  }
  const state = readState();
  state[id] = enabled;
  writeState(state);
  return listPlugins();
}

/** 启用插件的 MCP 配置；名称加插件前缀，避免与 mcp.json 里的条目冲突。 */
export function pluginMcpServers(): { name: string; value: Record<string, unknown> }[] {
  return listPlugins()
    .filter((plugin) => plugin.enabled && !plugin.error)
    .flatMap((plugin) =>
      Object.entries(plugin.mcpServers ?? {}).map(([name, value]) => ({
        name: plugin.id + ':' + name,
        value,
      })),
    );
}
/** 已启用插件的 Skills 目录，供 Agent 的 Skills 发现逻辑合并。 */
export function pluginSkillDirectories(): string[] {
  return listPlugins()
    .filter((plugin) => plugin.enabled && !plugin.error)
    .flatMap((plugin) =>
      (plugin.skills ?? []).map((relative) => join(plugin.directory, relative)).filter(existsSync),
    );
}

export async function installPluginFromGitHub(url: string): Promise<PluginView> {
  const match = /github\.com\/([^/]+)\/([^/#?]+)/.exec(url.trim());
  if (!match) throw new Error('请输入 GitHub 仓库地址');
  const repo = match[2]!.replace(/\.git$/, '');
  const root = mkdtempSync(join(hostPorts().paths.userData(), 'plugin-tmp-'));
  for (const branch of ['main', 'master']) {
    const zipUrl = 'https://github.com/' + match[1] + '/' + repo + '/archive/refs/heads/' + branch + '.zip';
    const response = await hostPorts().network.fetch(zipUrl);
    if (!response.ok) continue;
    const zipPath = join(root, 'repo.zip');
    writeFileSync(zipPath, Buffer.from(await response.arrayBuffer()));
    const extractDir = join(root, 'src');
    mkdirSync(extractDir, { recursive: true });
    const tar = spawnSync('tar', ['-xf', zipPath, '-C', extractDir], { windowsHide: true });
    if (tar.status !== 0) throw new Error('解压失败');
    const directories = readdirSync(extractDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => join(extractDir, entry.name));
    const found = directories.find(
      (directory) =>
        existsSync(join(directory, 'plugin.json')) ||
        existsSync(join(directory, 'dsh-plugin.json')),
    );
    if (!found) throw new Error('仓库里没有 plugin.json');
    return installPlugin(found);
  }
  throw new Error('无法下载仓库，请检查地址或默认分支');
}








