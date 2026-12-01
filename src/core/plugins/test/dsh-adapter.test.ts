import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { provideTestHostPorts } from '../../test/host-mock';
import { importSkill } from '../../capabilities/skills';
import { readPluginManifest } from '../index';

function tempDir(): string {
  return mkdtempSync(join(tmpdir(), 'dela-plugin-test-'));
}

describe('dsh plugin adapter', () => {
  it('maps a dsh-plugin.json repo into a resource pack', () => {
    const directory = join(tempDir(), 'ds-harness-remote-main');
    mkdirSync(directory, { recursive: true });
    writeFileSync(
      join(directory, 'dsh-plugin.json'),
      JSON.stringify({ name: 'DSH Remote', version: '1.2.3', description: 'remote tools' }),
    );
    const manifest = readPluginManifest(directory);
    expect(manifest.id).toBe('ds-harness-remote');
    expect(manifest.kind).toBe('dsh');
    expect(manifest.version).toBe('1.2.3');
    expect(manifest.name).toBe('DSH Remote');
  });
});

describe('skill folder import', () => {
  it('copies a folder with SKILL.md into the user skill directory', async () => {
    const root = tempDir();
    const source = join(root, 'imported-skill');
    mkdirSync(source, { recursive: true });
    writeFileSync(
      join(source, 'SKILL.md'),
      '---\nname: imported-skill\ndescription: demo import\n---\n\n# Imported\n',
    );
    provideTestHostPorts({
      paths: { userData: (() => join(root, 'userData')) as never },
      database: (() => ({
        prepare: () => ({ get: () => undefined, all: () => [], run: () => undefined }),
      })) as never,
    });
    const skills = await importSkill(source);
    expect(skills.some((skill) => skill.name === 'imported-skill')).toBe(true);
  });
});


