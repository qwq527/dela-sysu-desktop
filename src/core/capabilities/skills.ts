// Skills 的发现、加载与注入由 Pi 完成；这里负责写入 Dela 内置 skill、给设置页列出可见 skill、维护禁用名单。
// 设置页按来处分组：内置、本机目录、每个本地项目；项目的按 SKILL.md 路径开关。
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { z } from 'zod';
import type { SkillOrigin, SkillView } from '../protocol/capabilities';
import { discoverProjectSkills } from './discovery';
import { pluginSkillDirectories } from '../plugins';
import { hostPorts } from '../ports';
import { configDirectory } from '../config-files';
import { builtinSkills } from './commands';

const SKILL_ENTRY_FILE = 'SKILL.md';

export function builtinSkillsDirectory(): string {
  return join(configDirectory(), 'skills');
}

export function globalSkillDirectories(): string[] {
  return [
    builtinSkillsDirectory(),
    join(hostPorts().paths.home(), '.agents', 'skills'),
    join(hostPorts().paths.userData(), 'skills'),
    ...pluginSkillDirectories(),
  ];
}

let builtinEnsured = false;
/** 进程内首次使用时把内置 Skill 覆写到 ~/.dela/skills（与 dela 命令面强绑定，用户的编辑会被还原）；先比后写，避开文件被占用。 */
export function ensureBuiltinSkills(): void {
  if (builtinEnsured) return;
  builtinEnsured = true;
  for (const skill of builtinSkills())
    for (const file of skill.files) {
      const path = join(builtinSkillsDirectory(), skill.name, file.path);
      if (existsSync(path) && readFileSync(path, 'utf8') === file.content) continue;
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, file.content, 'utf8');
    }
}

function description(path: string): string {
  const match = /^description:\s*(.*)$/m.exec(readFileSync(path, 'utf8'));
  return match?.[1]?.trim() ?? '';
}

export function readDisabledSkills(): Set<string> {
  const row = hostPorts()
    .database()
    .prepare("SELECT value FROM workspace_settings WHERE key='skills-disabled'")
    .get() as { value: string } | undefined;
  const parsed = z.array(z.string()).safeParse(row ? JSON.parse(row.value) : []);
  return new Set(parsed.success ? parsed.data : []);
}

const DISABLED_PATHS_KEY = 'skills-disabled-paths';

export function readDisabledSkillPaths(): Set<string> {
  try {
    const row = hostPorts()
      .database()
      .prepare('SELECT value FROM workspace_settings WHERE key=?')
      .get(DISABLED_PATHS_KEY) as { value: string } | undefined;
    const paths = z.array(z.string()).parse(JSON.parse(row?.value ?? '[]'));
    return new Set(paths.map((path) => resolve(path)));
  } catch {
    return new Set();
  }
}

function globalSkills(): SkillView[] {
  const disabled = readDisabledSkills();
  const skills: SkillView[] = [];
  const seen = new Set<string>();
  const builtin = new Set(builtinSkills().map((skill) => skill.name));
  for (const directory of globalSkillDirectories()) {
    if (!existsSync(directory)) continue;
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name, SKILL_ENTRY_FILE);
      if (!entry.isDirectory() || seen.has(entry.name) || !existsSync(path)) continue;
      seen.add(entry.name);
      const origin: SkillOrigin =
        directory === builtinSkillsDirectory() && builtin.has(entry.name) ? 'builtin' : 'user';
      skills.push({
        id: path,
        name: entry.name,
        description: description(path),
        enabled: !disabled.has(entry.name),
        path,
        origin,
      });
    }
  }
  return skills;
}

/** 每个本地项目里 Pi 会加载的项目级 Skill。远程项目的 Skill 在打开会话时从远端镜像，不在这里列。 */
async function projectSkills(disabledPaths: Set<string>): Promise<SkillView[]> {
  const projects = hostPorts().projects.local();
  const lists = await Promise.all(
    projects
      .filter((project) => existsSync(project.path))
      .map(async (project) =>
        (await discoverProjectSkills(project.path)).map((skill) => ({
          id: skill.path,
          name: skill.name,
          description: skill.description,
          path: skill.path,
          origin: 'project' as const,
          group: { id: project.id, label: project.name },
          enabled: !disabledPaths.has(skill.path),
        })),
      ),
  );
  return lists.flat();
}

export async function listSkills(): Promise<SkillView[]> {
  ensureBuiltinSkills();
  return [...globalSkills(), ...(await projectSkills(readDisabledSkillPaths()))];
}

export async function setGlobalSkillEnabled(name: string, enabled: boolean): Promise<void> {
  const disabled = readDisabledSkills();
  if (enabled) disabled.delete(name);
  else disabled.add(name);
  hostPorts()
    .database()
    .prepare("INSERT OR REPLACE INTO workspace_settings VALUES ('skills-disabled', ?)")
    .run(JSON.stringify([...disabled]));
}

export async function setSkillEnabled(id: string, enabled: boolean): Promise<SkillView[]> {
  const skill = await findSkill(id);
  if (skill.origin === 'project') {
    const disabled = readDisabledSkillPaths();
    if (enabled) disabled.delete(skill.path);
    else disabled.add(skill.path);
    hostPorts()
      .database()
      .prepare('INSERT OR REPLACE INTO workspace_settings VALUES (?, ?)')
      .run(DISABLED_PATHS_KEY, JSON.stringify([...disabled]));
  } else await setGlobalSkillEnabled(skill.name, enabled);
  return listSkills();
}

/** 按清单解析再读文件：渲染端传来的 id 必须是清单里的某一项，主进程不读清单外的路径。 */
/** 删除用户技能：只允许删 userData/skills 下的目录，内置与项目技能保持不变。 */
export async function deleteSkill(id: string): Promise<SkillView[]> {
  const skill = await findSkill(id);
  const root = resolve(join(hostPorts().paths.userData(), 'skills'));
  const directory = resolve(skillDirectory(skill));
  if (!directory.startsWith(root + sep)) throw new Error('只能删除用户目录下的技能');
  rmSync(directory, { recursive: true, force: true });
  return listSkills();
}
export async function findSkill(id: string): Promise<SkillView> {
  const skill = (await listSkills()).find((item) => item.id === id);
  if (!skill) throw new Error('Skill 不存在或已被移除');
  return skill;
}

export async function readSkill(id: string): Promise<string> {
  return readFileSync((await findSkill(id)).path, 'utf8');
}

export async function revealSkill(id: string): Promise<void> {
  hostPorts().desktop.reveal((await findSkill(id)).path);
}

export function skillDirectory(skill: SkillView): string {
  return dirname(skill.path);
}

export async function createSkill(input: {
  name: string;
  description: string;
  instructions: string;
}): Promise<SkillView[]> {
  const base = input.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const id = base || `skill-${Date.now()}`;
  const directory = join(hostPorts().paths.userData(), 'skills', id);
  if (existsSync(directory)) throw new Error(`技能 ${id} 已存在，请换个名字`);
  mkdirSync(directory, { recursive: true });
  const content = `---\nname: ${id}\nversion: 1.0.0\ndescription: ${JSON.stringify(
    input.description.trim(),
  )}\n---\n\n${input.instructions.trim()}\n`;
  writeFileSync(join(directory, 'SKILL.md'), content, 'utf8');
  return listSkills();
}

export async function importSkill(sourceDirectory: string): Promise<SkillView[]> {
  const entry = join(sourceDirectory, 'SKILL.md');
  if (!existsSync(entry)) throw new Error('所选目录里没有 SKILL.md');
  const name = basename(resolve(sourceDirectory));
  const target = join(hostPorts().paths.userData(), 'skills', name);
  cpSync(sourceDirectory, target, { recursive: true, force: true });
  return listSkills();
}



