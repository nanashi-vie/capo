import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { buildCli } from './helpers/buildCli.js';

describe('installed command', () => {
  it('runs through an npm link style symlink after a clean build', () => {
    const copy = buildCli();
    const link = join(copy, 'capo');
    symlinkSync(join(copy, 'dist', 'cli.js'), link);

    const r = spawnSync(link, [], { cwd: copy, encoding: 'utf8' });
    expect(r.error).toBeUndefined();
    expect(r.stdout).toContain('capo run <plan.md>');
    expect(r.status).toBe(1);
  });
});
