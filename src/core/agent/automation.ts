// 自动化任务：按固定间隔把一段提示重新发给某个会话；存 JSON，随进程定时执行。
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hostPorts } from '../ports';
import { askSession } from './session/run';

export interface AutomationTask {
  id: string;
  sessionId: string;
  prompt: string;
  intervalMinutes: number;
  enabled: boolean;
  createdAt: string;
  lastRunAt?: string;
}

let tasks: AutomationTask[] | null = null;
let timer: NodeJS.Timeout | null = null;

function file(): string {
  const dir = hostPorts().paths.userData();
  mkdirSync(dir, { recursive: true });
  return join(dir, 'automation-tasks.json');
}

function load(): AutomationTask[] {
  if (tasks) return tasks;
  try {
    tasks = JSON.parse(readFileSync(file(), 'utf8')) as AutomationTask[];
  } catch {
    tasks = [];
  }
  return tasks;
}

function save(): void {
  writeFileSync(file(), JSON.stringify(tasks ?? [], null, 2));
}

async function tick(): Promise<void> {
  const now = Date.now();
  for (const task of load()) {
    if (!task.enabled) continue;
    const last = Date.parse(task.lastRunAt ?? task.createdAt);
    if (Number.isNaN(last) || now - last < task.intervalMinutes * 60_000) continue;
    task.lastRunAt = new Date().toISOString();
    save();
    try {
      await askSession(task.sessionId, {
        text: task.prompt,
        attachments: [],
        context: [],
        comments: [],
      });
    } catch (error) {
      console.error('自动化任务执行失败', error);
    }
  }
}

function ensureTimer(): void {
  if (timer) return;
  timer = setInterval(() => void tick(), 60_000);
  timer.unref();
}

export function listAutomationTasks(): AutomationTask[] {
  ensureTimer();
  return [...load()];
}

export function createAutomationTask(input: {
  sessionId: string;
  prompt: string;
  intervalMinutes: number;
}): AutomationTask {
  ensureTimer();
  const task: AutomationTask = {
    id: randomUUID(),
    sessionId: input.sessionId,
    prompt: input.prompt,
    intervalMinutes: Math.max(1, Math.round(input.intervalMinutes)),
    enabled: true,
    createdAt: new Date().toISOString(),
  };
  load().unshift(task);
  save();
  return task;
}

export function setAutomationEnabled(id: string, enabled: boolean): AutomationTask | null {
  const task = load().find((item) => item.id === id);
  if (!task) return null;
  task.enabled = enabled;
  save();
  return task;
}

export function deleteAutomationTask(id: string): void {
  tasks = load().filter((item) => item.id !== id);
  save();
}

export function runAutomationTask(id: string): boolean {
  const task = load().find((item) => item.id === id);
  if (!task) return false;
  task.lastRunAt = new Date().toISOString();
  save();
  void askSession(task.sessionId, {
    text: task.prompt,
    attachments: [],
    context: [],
    comments: [],
  }).catch((error: unknown) => console.error('自动化任务执行失败', error));
  return true;
}
