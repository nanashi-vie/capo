import { describe, it, expect } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { exitReason, runInvocation, runWorker, buildBrief, type WorkerEvent } from '../src/worker.js';
import { compileStream } from '../src/adapters/stream.js';
import { BLOCKED_MARKER } from '../src/paths.js';
import { createTaskWorktree, ensureBranches, ensureExcluded, git } from '../src/git.js';
import { ConfigGuard } from '../src/guard.js';
import { fakeAdapter } from './helpers/fakeTool.js';
import { CLAUDE, claudeCall, claudeResult } from './helpers/streams.js';
import { makeRepo } from './helpers/tmpRepo.js';
import type { Plan, PlanTask } from '../src/plan/parse.js';

function setup() {
  const root = makeRepo();
  ensureExcluded(root, '.capo/');
  ensureBranches(root, 'main', 'dev', 'feat/x');
  return { root, wt: createTaskWorktree(root, 'x', 1) };
}
const jobFor = (wt: string) => ({ worktree: wt, prompt: 'go', model: null, policy: { allowCommands: [] }, mode: 'work' as const });
const count = (wt: string) => Number(git(wt, ['rev-list', '--count', 'HEAD']).trim());

describe('runWorker', () => {
  const run = (mode: string, extra: Partial<Parameters<typeof runWorker>[0]> = {}, extraEnv: Record<string, string> = {}) => {
    const { root, wt } = setup();
    const before = count(wt);
    const promise = runWorker({
      adapter: fakeAdapter('fake', mode, { extraEnv: { FAKE_OUTSIDE_DIR: root, ...extraEnv } }),
      job: jobFor(wt), guardPaths: [root], configGuard: new ConfigGuard(root, join(root, '.capo', 'tampered')), timeoutMs: 20000, testCommand: 'echo tests-ok', commitMessage: 'task 1', ...extra,
    });
    return { root, wt, before, promise };
  };

  it('write -> changed with one new commit and test output', async () => {
    const { wt, before, promise } = run('write');
    const r = await promise;
    expect(r.outcome).toBe('changed');
    expect(count(wt)).toBe(before + 1);
    expect(r.testOutput).toContain('tests-ok');
    expect(r.model).toBe('fake-model-1');
  });
  it('none -> no_changes without new commit', async () => {
    const { wt, before, promise } = run('none');
    expect((await promise).outcome).toBe('no_changes');
    expect(count(wt)).toBe(before);
  });
  it('hang -> timeout quickly and process killed', async () => {
    const pidFile = join(mkdtempSync(join(tmpdir(), 'capo-pid-')), 'pid');
    const started = Date.now();
    const { promise } = run('hang', { timeoutMs: 500 }, { FAKE_PID_FILE: pidFile });
    const r = await promise;
    expect(r.outcome).toBe('timeout');
    expect(Date.now() - started).toBeLessThan(3000 + 2000);
    const pid = Number(readFileSync(pidFile, 'utf8'));
    expect(() => process.kill(pid, 0)).toThrow();
  });
  it('block -> blocked, marker not committed', async () => {
    const { wt, promise } = run('block');
    const r = await promise;
    expect(r.outcome).toBe('blocked');
    expect(r.block?.kind).toBe('needs_library');
    expect(git(wt, ['log', '--name-only', '--format=']).includes(BLOCKED_MARKER)).toBe(false);
  });
  it('outside -> outside_write naming the file', async () => {
    const { promise } = run('outside');
    const r = await promise;
    expect(r.outcome).toBe('outside_write');
    expect(r.block?.detail).toContain('stray.txt');
  });
  it('reports its test run only when the worker changed something', async () => {
    const seen: WorkerEvent[] = [];
    await run('write', { testCommand: 'exit 1', onEvent: (e) => seen.push(e) }).promise;
    expect(seen).toEqual([{ type: 'tests_started' }, { type: 'tests_finished', passed: false, timedOut: false }]);
    const none: WorkerEvent[] = [];
    await run('none', { onEvent: (e) => none.push(e) }).promise;
    expect(none).toEqual([]);
  });
  const streaming = (mode: string, lines: string[] = []) => {
    const file = join(mkdtempSync(join(tmpdir(), 'capo-stream-')), 'lines.jsonl');
    writeFileSync(file, lines.map((l) => `${l}\n`).join(''));
    return { adapter: fakeAdapter('fake', mode, { stream: CLAUDE, extraEnv: { FAKE_STREAM_FILE: file } }) };
  };
  it('reports activity while the worker runs, with the real model', async () => {
    const seen: WorkerEvent[] = [];
    const lines = [claudeCall('1', 'Read', { file_path: 'a.ts' }), 'rác', claudeCall('2', 'Edit', { file_path: 'a.ts' }), claudeCall('3', 'Edit', { file_path: 'b.ts' })];
    const r = await run('write', { ...streaming('write', lines), onEvent: (e) => seen.push(e) }).promise;
    expect(seen).toEqual([
      { type: 'activity', activity: { kind: 'read', target: 'a.ts' }, summary: 'đọc a.ts', model: 'claude-sonnet-5-6' },
      { type: 'activity', activity: { kind: 'edit', target: 'a.ts' }, summary: 'sửa a.ts', model: 'claude-sonnet-5-6' },
      { type: 'activity', activity: { kind: 'edit', target: 'b.ts' }, summary: 'sửa b.ts', model: 'claude-sonnet-5-6' },
      { type: 'tests_started' }, { type: 'tests_finished', passed: true, timedOut: false }]);
    expect(r.outcome).toBe('changed');
    expect(r.model).toBe('claude-sonnet-5-6');
  });
  it('survives an activity callback that throws', async () => {
    const lines = ['a', 'b', 'c'].map((f, i) => claudeCall(String(i), 'Read', { file_path: f }));
    const r = await run('write', { ...streaming('write', lines), onEvent: (e) => { if (e.type === 'activity') throw new Error('ENOSPC'); } }).promise;
    expect(r.outcome).toBe('changed');
    expect(r.model).toBe('claude-sonnet-5-6');
  });
  it('explains an exit without stderr by the final text', async () => {
    const r = await run('autherror', streaming('autherror')).promise;
    expect(r.outcome).toBe('error');
    expect(r.block?.detail).toBe('Mã thoát 1: Failed to authenticate: OAuth session expired');
  });
  it('crash without changes -> error', async () => {
    const { promise } = run('crash');
    expect((await promise).outcome).toBe('error');
  });
});

describe('runInvocation', () => {
  it('captures code and stdout', async () => {
    const { wt } = setup();
    const inv = fakeAdapter('fake', 'write').build(jobFor(wt));
    const r = await runInvocation(inv, wt, 20000);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain('"result":"done"');
    expect(existsSync(join(wt, 'inside.txt'))).toBe(true);
  });
  it('splits lines without breaking Vietnamese text', async () => {
    const script = `const b = Buffer.from('Xin chào\\nviệc cuối'); const i = b.indexOf(0xc3) + 1;
      process.stdout.write(b.subarray(0, i)); setTimeout(() => process.stdout.write(b.subarray(i)), 50);`;
    const lines: string[] = [];
    const r = await runInvocation({ cmd: process.execPath, args: ['-e', script], env: {} }, tmpdir(), 20000, (l) => lines.push(l));
    expect(r.stdout).toBe('Xin chào\nviệc cuối');
    expect(lines).toEqual(['Xin chào', 'việc cuối']);
  });
  it('times out hung processes', async () => {
    const { wt } = setup();
    const inv = fakeAdapter('fake', 'hang').build(jobFor(wt));
    expect((await runInvocation(inv, wt, 500)).timedOut).toBe(true);
  });
});

describe('buildBrief', () => {
  const task: PlanTask = { id: 1, name: 'Tạo bảng', tool: 'claude', model: null, waitsOn: [], files: ['src/a.ts'], body: '### Task 1: Tạo bảng\nnội dung' };
  const plan: Plan = { path: 'docs/plan.md', slug: 'p', title: 'P', approved: true, libraries: [], tasks: [task] };
  it('contains task name, spec path, marker and review notes', () => {
    const brief = buildBrief(plan, task, 'docs/spec.md', 'sửa lại chỗ X');
    expect(brief).toContain('Tạo bảng');
    expect(brief).toContain('docs/spec.md');
    expect(brief).toContain(BLOCKED_MARKER);
    expect(brief).toContain('.capo-blocked.json');
    expect(brief).toContain('sửa lại chỗ X');
    expect(buildBrief(plan, task, 'docs/spec.md', null)).not.toContain('sửa lại chỗ X');
  });
});

describe('exitReason', () => {
  const readLine = compileStream('claude', CLAUDE);
  const ended = (stdout: string, stderr = '') => ({ code: 1, stdout, stderr, timedOut: false });
  const login = '{"type":"result","is_error":true,"result":"Failed to authenticate"}';

  it('finds the answer of a tool with or without stream', () => {
    expect(exitReason(ended(`${claudeCall('1', 'Read', { file_path: 'a' })}\n${login}\n`), readLine)).toBe('Failed to authenticate');
    expect(exitReason(ended(login), null)).toBe('Failed to authenticate');
  });
  it('keeps the answer when stderr only holds a warning', () => {
    expect(exitReason(ended(login, '(node:1) Warning: punycode\n'), readLine)).toBe('Failed to authenticate | (node:1) Warning: punycode');
  });
  it('falls back to the last plain line, never to the JSON of a stream', () => {
    expect(exitReason(ended('Đang chạy\nLỗi: chưa đăng nhập\n'), readLine)).toBe('Lỗi: chưa đăng nhập');
    expect(exitReason(ended(`${claudeResult('1', 'nội dung file')}\n`), readLine)).toBe('');
    expect(exitReason(ended(''), null)).toBe('');
  });
  it('stays within 500 characters', () => {
    const long = JSON.stringify({ type: 'result', result: 'a'.repeat(900) });
    expect(exitReason(ended(long, 'b'.repeat(900)), readLine)).toBe(`${'a'.repeat(248)} | ${'b'.repeat(248)}`);
    expect(exitReason(ended('', 'b'.repeat(900)), readLine)).toBe('b'.repeat(500));
  });
});
