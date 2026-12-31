import { describe, it, expect } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));

describe('installed command', () => {
  it('runs through an npm link style symlink after a clean build', () => {
    const copy = mkdtempSync(join(tmpdir(), 'capo-build-'));
    for (const f of ['package.json', 'tsconfig.json', 'src']) cpSync(join(repo, f), join(copy, f), { recursive: true });
    symlinkSync(join(repo, 'node_modules'), join(copy, 'node_modules'));
    execFileSync('npm', ['run', 'build'], { cwd: copy, stdio: 'pipe' });
    const link = join(copy, 'capo');
    symlinkSync(join(copy, 'dist', 'cli.js'), link);

    const r = spawnSync(link, [], { cwd: copy, encoding: 'utf8' });
    expect(r.error).toBeUndefined();
    expect(r.stdout).toContain('capo run <plan.md>');
    expect(r.status).toBe(1);
  });
});
