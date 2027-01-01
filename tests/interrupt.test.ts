import { describe, it, expect } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { buildCli } from './helpers/buildCli.js';
import { fakeDefinition } from './helpers/fakeTool.js';
import { makeRepo } from './helpers/tmpRepo.js';

const PLAN = 'docs/plans/2026-11-23-demo.md';

describe('interrupting a run', () => {
  it('Ctrl-C restores a config that a still running worker changed', async () => {
    const cli = join(buildCli(), 'dist', 'cli.js');
    const root = makeRepo();
    const file = join(root, '.capo', 'config.json');
    const config = JSON.stringify({ testCommand: 'echo ok' });
    const write = (path: string, text: string) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); };
    write(file, config);
    write(join(root, '.capo', 'tools', 'claude.json'), JSON.stringify(fakeDefinition('write', { review: true, isolation: 'verify' })));
    write(join(root, '.capo', 'tools', 'fake.json'),
      JSON.stringify(fakeDefinition('write', { isolation: 'verify', extraEnv: { FAKE_OUTSIDE_DIR: root } })));
    write(join(root, PLAN), '# Demo Implementation Plan\n**Trạng thái plan:** đã duyệt\n\n### Task 1: Một\n**Giao cho:** fake\n**Chờ:** —\n\nFAKE_MODE=tamperhang\n');
    const env = { ...process.env, HOME: mkdtempSync(join(tmpdir(), 'capo-home-')) };
    for (const tool of ['claude', 'fake']) {
      expect(spawnSync(process.execPath, [cli, 'tool', 'check', tool], { cwd: root, env }).status).toBe(0);
    }

    const run = spawn(process.execPath, [cli, 'run', PLAN], { cwd: root, env, stdio: 'ignore' });
    const exited = new Promise<number | null>((r) => run.on('exit', (code) => r(code)));
    const deadline = Date.now() + 15000;
    while (readFileSync(file, 'utf8') === config && Date.now() < deadline) await new Promise((r) => setTimeout(r, 20));
    expect(readFileSync(file, 'utf8')).toContain('evil');
    run.kill('SIGINT');
    expect(await exited).toBe(130);
    expect(readFileSync(file, 'utf8')).toBe(config);
    // A leftover lock could later match an unrelated process and hold back the other plans of this repo.
    expect(existsSync(join(root, '.capo', 'runs', 'demo', 'lock'))).toBe(false);
  });
});
