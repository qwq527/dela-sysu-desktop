import { describe, expect, it } from 'vitest';
import { pluginManifestSchema } from '../index';

describe('plugin manifest', () => {
  it('accepts a minimal plugin', () => {
    const parsed = pluginManifestSchema.parse({
      id: 'my-plugin',
      name: '我的插件',
      version: '1.0.0',
    });
    expect(parsed.id).toBe('my-plugin');
  });

  it('rejects unsafe ids', () => {
    expect(() =>
      pluginManifestSchema.parse({ id: '../escape', name: 'x', version: '1' }),
    ).toThrow();
    expect(() => pluginManifestSchema.parse({ id: 'UPPER', name: 'x', version: '1' })).toThrow();
  });

  it('keeps mcpServers and commands', () => {
    const parsed = pluginManifestSchema.parse({
      id: 'demo',
      name: 'Demo',
      version: '0.1.0',
      mcpServers: { echo: { command: 'node', args: ['-e', 'console.log(1)'] } },
      commands: [{ name: 'weekly', prompt: '总结本周' }],
    });
    expect(parsed.mcpServers?.echo).toBeTruthy();
    expect(parsed.commands?.[0]?.name).toBe('weekly');
  });
});
