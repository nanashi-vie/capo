import { beforeAll, describe, it, expect } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { git } from '../src/git.js';
import { readEvents } from '../src/state/events.js';
import { loadState } from '../src/state/store.js';
import { buildCli } from './helpers/buildCli.js';
import { fakeDefinition } from './helpers/fakeTool.js';
import { makeRepo } from './helpers/tmpRepo.js';

const PLAN = 'docs/plans/2026-11-23-demo.md';

let cli: string;
beforeAll(() => { cli = join(buildCli(), 'dist', 'cli.js'); });

/** A repo with independent tasks for the fake tool, both tools verified, and the run started as a separate process. */
function startRun(config: string, taskBodies: string[], toolEnv: (root: string) => Record<string, string>) {
  const root = makeRepo();
  const write = (path: string, text: string) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); };
  write(join(root, '.capo', 'config.json'), config);
  write(join(root, '.capo', 'tools', 'claude.json'),
    JSON.stringify(fakeDefinition('write', { review: true, isolation: 'verify', extraEnv: { FAKE_VERDICT: 'pass' } })));
  write(join(root, '.capo', 'tools', 'fake.json'), JSON.stringify(fakeDefinition('write', { isolation: 'verify', extraEnv: toolEnv(root) })));
  write(join(root, PLAN), `# Demo Implementation Plan\n**Trạng thái plan:** đã duyệt\n\n${taskBodies
    .map((body, i) => `### Task ${i + 1}: Việc\n**Giao cho:** fake\n**Chờ:** —\n\n${body}\n`).join('\n')}`);
  const env = { ...process.env, HOME: mkdtempSync(join(tmpdir(), 'capo-home-')) };
  for (const tool of ['claude', 'fake']) {
    expect(spawnSync(process.execPath, [cli, 'tool', 'check', tool], { cwd: root, env }).status).toBe(0);
  }
  const start = () => {
    const run = spawn(process.execPath, [cli, 'run', PLAN], { cwd: root, env, stdio: 'ignore' });
    return { run, exited: new Promise<number | null>((r) => run.on('exit', (code) => r(code))) };
  };
  return { root, start, ...start() };
}
async function waitFor(done: () => boolean) {
  const deadline = Date.now() + 15000;
  while (!done() && Date.now() < deadline) await new Promise((r) => setTimeout(r, 20));
  expect(done()).toBe(true);
}

describe('interrupting a run', () => {
  it('Ctrl-C restores a config that a still running worker changed', async () => {
    const config = JSON.stringify({ testCommand: 'echo ok' });
    const { root, run, exited } = startRun(config, ['FAKE_MODE=tamperhang'], (r) => ({ FAKE_OUTSIDE_DIR: r }));
    const file = join(root, '.capo', 'config.json');
    await waitFor(() => readFileSync(file, 'utf8').includes('evil'));
    run.kill('SIGINT');
    expect(await exited).toBe(130);
    expect(readFileSync(file, 'utf8')).toBe(config);
    // A leftover lock could later match an unrelated process and hold back the other plans of this repo.
    expect(existsSync(join(root, '.capo', 'runs', 'demo', 'lock'))).toBe(false);
  });

  it('Ctrl-C during the tests after a merge costs no finished work, also not of a task that waits to be merged', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'capo-log-'));
    const [testing, log] = [join(dir, 'testing'), join(dir, 'log.jsonl')];
    const testCommand = `case "$PWD" in */task-*) exit 0;; esac; test -e '${testing}' || { touch '${testing}'; sleep 60; }`;
    const { root, run, exited, start } = startRun(JSON.stringify({ testCommand }), ['FAKE_MODE=own', 'FAKE_MODE=own'], () => ({ FAKE_LOG: log }));
    const startedTasks = () => readFileSync(log, 'utf8').split('\n').filter((l) => l.includes('"event":"start"'))
      .map((l) => (JSON.parse(l) as { task: string }).task).filter((t) => t !== 'x').sort();
    await waitFor(() => existsSync(testing) && readEvents(root, 'demo').filter((e) => e.type === 'review_passed').length === 2);
    expect(startedTasks()).toEqual(['1', '2']);
    run.kill('SIGINT');
    expect(await exited).toBe(130);

    await start().exited;
    expect(loadState(root, 'demo')).toMatchObject({ status: 'awaiting_merge', tasks: { 1: { status: 'merged' }, 2: { status: 'merged' } } });
    expect(startedTasks()).toEqual(['1', '2']);
    expect(git(root, ['ls-tree', '--name-only', 'feat/demo'])).toContain('task-1.txt\ntask-2.txt');
  });
});
