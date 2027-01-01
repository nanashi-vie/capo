import { describe, it, expect } from 'vitest';
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigGuard } from '../src/guard.js';

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'capo-guard-'));
  const at = (...p: string[]) => join(root, '.capo', ...p);
  mkdirSync(at('tools'), { recursive: true });
  writeFileSync(at('config.json'), 'original');
  writeFileSync(at('tools', 'acct.json'), 'tool');
  return { root, at, guard: () => new ConfigGuard(root, at('saved')) };
}
const read = (p: string) => readFileSync(p, 'utf8');

describe('ConfigGuard', () => {
  it('reports nothing when nothing changed', () => {
    const guard = setup().guard();
    guard.enforce();
    expect(guard.incidents).toEqual([]);
  });

  it('puts back edited and deleted files and removes added ones', () => {
    const { at, guard: make } = setup();
    const guard = make();
    writeFileSync(at('config.json'), 'edited');
    rmSync(at('tools', 'acct.json'));
    writeFileSync(at('permissions.json'), 'added');
    guard.enforce();
    expect(read(at('config.json'))).toBe('original');
    expect(read(at('tools', 'acct.json'))).toBe('tool');
    expect(existsSync(at('permissions.json'))).toBe(false);
    expect(guard.incidents).toHaveLength(1);
    expect(guard.incidents[0].files.sort()).toEqual(
      ['.capo/config.json', '.capo/permissions.json', '.capo/tools/acct.json']);
  });

  it('keeps each changed version in its own directory', () => {
    const { root, at, guard: make } = setup();
    const guard = make();
    for (const text of ['first', 'second']) {
      writeFileSync(at('config.json'), text);
      guard.enforce();
    }
    expect(guard.incidents.map((i) => read(join(root, i.savedAt!, 'config.json')))).toEqual(['first', 'second']);
  });

  it('has no saved copy to point at when files were only deleted', () => {
    const { at, guard: make } = setup();
    const guard = make();
    rmSync(at('config.json'));
    guard.enforce();
    expect(read(at('config.json'))).toBe('original');
    expect(guard.incidents[0].savedAt).toBeNull();
  });

  it('does not write through a symlink that replaced a file', () => {
    const { root, at, guard: make } = setup();
    const guard = make();
    const victim = join(root, 'victim.txt');
    writeFileSync(victim, 'untouched');
    rmSync(at('config.json'));
    symlinkSync(victim, at('config.json'));
    guard.enforce();
    expect(read(victim)).toBe('untouched');
    expect(lstatSync(at('config.json')).isSymbolicLink()).toBe(false);
    expect(read(at('config.json'))).toBe('original');
  });

  it('notices a symlink whose content still matches', () => {
    const { root, at, guard: make } = setup();
    const guard = make();
    const twin = join(root, 'twin.json');
    writeFileSync(twin, 'original');
    rmSync(at('config.json'));
    symlinkSync(twin, at('config.json'));
    guard.enforce();
    expect(lstatSync(at('config.json')).isSymbolicLink()).toBe(false);
  });

  it('keeps a symlink the user already had and restores the content behind it', () => {
    const { root, at, guard: make } = setup();
    const target = join(root, 'dotfiles.json');
    writeFileSync(target, 'original');
    rmSync(at('config.json'));
    symlinkSync(target, at('config.json'));
    const guard = make();
    writeFileSync(at('config.json'), 'edited');
    guard.enforce();
    expect(readlinkSync(at('config.json'))).toBe(target);
    expect(read(target)).toBe('original');
    expect(read(join(root, guard.incidents[0].savedAt!, 'config.json'))).toBe('edited');
  });

  it('puts back a tools directory that was swapped for a symlink', () => {
    const { root, at, guard: make } = setup();
    const guard = make();
    const fake = join(root, 'fake-tools');
    mkdirSync(fake);
    writeFileSync(join(fake, 'acct.json'), 'tool');
    rmSync(at('tools'), { recursive: true });
    symlinkSync(fake, at('tools'));
    guard.enforce();
    expect(lstatSync(at('tools')).isSymbolicLink()).toBe(false);
    expect(read(at('tools', 'acct.json'))).toBe('tool');
  });
});
