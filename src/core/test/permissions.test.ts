import { describe, expect, it } from 'vitest';
import { decidePermission } from '../permissions';

const root = 'D:/work/project';

describe('permission modes', () => {
  it('readonly blocks mutations but allows reads', () => {
    expect(decidePermission('readonly', { tool: 'read' }).allowed).toBe(true);
    expect(decidePermission('readonly', { tool: 'write', paths: [`${root}/a.md`] }).allowed).toBe(
      false,
    );
    expect(decidePermission('readonly', { tool: 'bash' }).allowed).toBe(false);
  });

  it('workspace allows writes inside and blocks outside', () => {
    expect(
      decidePermission('workspace', {
        tool: 'write',
        paths: [`${root}/src/a.ts`],
        workspaceRoot: root,
      }).allowed,
    ).toBe(true);
    expect(
      decidePermission('workspace', {
        tool: 'write',
        paths: ['D:/work/other/a.ts'],
        workspaceRoot: root,
      }).allowed,
    ).toBe(false);
  });

  it('workspace without a project behaves like readonly for mutations', () => {
    expect(decidePermission('workspace', { tool: 'write', paths: ['a.md'] }).allowed).toBe(false);
    expect(decidePermission('workspace', { tool: 'read' }).allowed).toBe(true);
  });

  it('full allows everything', () => {
    expect(decidePermission('full', { tool: 'bash' }).allowed).toBe(true);
    expect(decidePermission('full', { tool: 'write', paths: ['C:/Windows/x'] }).allowed).toBe(true);
  });
});
