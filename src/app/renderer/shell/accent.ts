// 强调色：写入 CSS 变量，不进入主题系统；选择存在 localStorage。
export interface AccentDef {
  id: string;
  label: string;
  accent: string;
  ink: string;
  tint: string;
  selected: string;
}

export const accents: AccentDef[] = [
  {
    id: 'green',
    label: '绿色',
    accent: 'oklch(0.60 0.16 152)',
    ink: 'oklch(0.50 0.15 152)',
    tint: 'oklch(0.96 0.03 152)',
    selected: 'oklch(0.94 0.04 152)',
  },
  {
    id: 'blue',
    label: '蓝色',
    accent: 'oklch(0.626 0.205 254.947)',
    ink: 'oklch(0.556 0.187 255.617)',
    tint: 'oklch(0.96 0.019 252.878)',
    selected: 'oklch(0.94 0.04 255)',
  },
  {
    id: 'purple',
    label: '紫色',
    accent: 'oklch(0.60 0.18 300)',
    ink: 'oklch(0.50 0.17 300)',
    tint: 'oklch(0.96 0.03 300)',
    selected: 'oklch(0.94 0.04 300)',
  },
  {
    id: 'orange',
    label: '橙色',
    accent: 'oklch(0.68 0.16 60)',
    ink: 'oklch(0.55 0.15 60)',
    tint: 'oklch(0.96 0.04 60)',
    selected: 'oklch(0.94 0.05 60)',
  },
  {
    id: 'red',
    label: '红色',
    accent: 'oklch(0.62 0.19 25)',
    ink: 'oklch(0.52 0.18 25)',
    tint: 'oklch(0.96 0.03 25)',
    selected: 'oklch(0.94 0.04 25)',
  },
  {
    id: 'teal',
    label: '青色',
    accent: 'oklch(0.62 0.12 190)',
    ink: 'oklch(0.52 0.11 190)',
    tint: 'oklch(0.96 0.03 190)',
    selected: 'oklch(0.94 0.04 190)',
  },
];

const storageKey = 'dela-accent';

export function applyAccent(id: string): void {
  const accent = accents.find((item) => item.id === id) ?? accents[0]!;
  const style = document.documentElement.style;
  style.setProperty('--accent', accent.accent);
  style.setProperty('--accent-ink', accent.ink);
  style.setProperty('--accent-tint', accent.tint);
  style.setProperty('--selected', accent.selected);
  localStorage.setItem(storageKey, accent.id);
}

export function applyStoredAccent(): void {
  applyAccent(localStorage.getItem(storageKey) ?? 'green');
}

export function currentAccent(): string {
  return localStorage.getItem(storageKey) ?? 'green';
}
