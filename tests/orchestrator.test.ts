import { describe, it, expect, vi } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { runPlan, retryTask, mergeToDev, preflightTools, type RunDeps } from '../src/orchestrator.js';
import { ReviewError } from '../src/review.js';
import { loadAdapters } from '../src/adapters/load.js';
import { compileTool } from '../src/adapters/definition.js';
import type { Adapter } from '../src/adapters/types.js';
import { loadState, saveState } from '../src/state/store.js';
import { readEvents } from '../src/state/events.js';
import { git } from '../src/git.js';
import { fakeAdapter, fakeDefinition } from './helpers/fakeTool.js';
import { CLAUDE, claudeCall } from './helpers/streams.js';
import { makeRepo } from './helpers/tmpRepo.js';
import type { runReview } from '../src/review.js';

const PLAN_PATH = 'docs/superpowers/plans/2026-11-23-demo.md';
const PASS = { verdict: { verdict: 'pass' as const, notes: '', items: [], planChange: null }, model: 'rev-1' };

interface T { id: number; wait?: string; tool?: string; body?: string }
function planText(tasks: T[], status = 'đã duyệt'): string {
  const blocks = tasks.map((t) => `### Task ${t.id}: Việc ${t.id}\n**Giao cho:** ${t.tool ?? 'fake'}\n**Chờ:** ${t.wait ?? '—'}\n\n${t.body ?? ''}\n`);
  return `# Demo Implementation Plan\n**Trạng thái plan:** ${status}\n**Spec:** \`docs/spec.md\`\n\n${blocks.join('\n')}`;
}
const FOUR: T[] = [{ id: 1 }, { id: 2, wait: '1' }, { id: 3, wait: '1' }, { id: 4, wait: '2, 3' }];

function project(text: string, maxParallel = 3) {
  const root = makeRepo();
  mkdirSync(join(root, '.capo'), { recursive: true });
  writeFileSync(join(root, '.capo', 'config.json'), JSON.stringify({ testCommand: 'echo ok', maxParallel }));
  mkdirSync(join(root, dirname(PLAN_PATH)), { recursive: true });
  writeFileSync(join(root, PLAN_PATH), text);
  return root;
}
function deps(over: Partial<RunDeps> & { env?: Record<string, string>; fakeOpts?: { maxParallel?: number } } = {}) {
  const { env, fakeOpts, ...rest } = over;
  const adapters = new Map<string, Adapter>([
    ['fake', fakeAdapter('fake', 'write', { extraEnv: env, ...fakeOpts })],
    ['claude', fakeAdapter('claude', 'write', { review: true })],
  ]);
  const review = vi.fn(async () => PASS) as unknown as typeof runReview & ReturnType<typeof vi.fn>;
  const notify = vi.fn();
  return { adapters, verifications: {}, review, notify, which: () => true,
    home: mkdtempSync(join(tmpdir(), 'capo-home-')), ...rest } as RunDeps & { review: ReturnType<typeof vi.fn>; notify: ReturnType<typeof vi.fn> };
}
const logFile = () => join(mkdtempSync(join(tmpdir(), 'capo-log-')), 'log.jsonl');
function readLog(file: string) {
  return readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { task: string; event: string; t: number });
}
function span(log: ReturnType<typeof readLog>, task: string) {
  const mine = log.filter((l) => l.task === task);
  return { start: Math.min(...mine.filter((l) => l.event === 'start').map((l) => l.t)),
    end: Math.max(...mine.filter((l) => l.event === 'end').map((l) => l.t)) };
}
const branches = (root: string) => git(root, ['branch', '--list']);

describe('runPlan', () => {
  it('happy path ends awaiting_merge with 4 merges and dev untouched', async () => {
    const root = project(planText(FOUR));
    const d = deps();
    const devBefore = (() => { try { return git(root, ['rev-parse', 'dev']); } catch { return null; } })();
    const state = await runPlan(root, PLAN_PATH, d);
    expect(state.status).toBe('awaiting_merge');
    expect(Object.values(state.tasks).every((t) => t.status === 'merged')).toBe(true);
    expect(git(root, ['log', 'feat/demo', '--merges', '--oneline']).trim().split('\n')).toHaveLength(4);
    expect(git(root, ['rev-parse', 'dev']).trim()).toBe(git(root, ['rev-parse', 'main']).trim());
    expect(devBefore).toBeNull();
    expect(d.notify).toHaveBeenCalledTimes(1);
    expect(d.notify).toHaveBeenCalledWith(`Capo · ${basename(root)} / demo`, 'Xong cả 4 task, chờ bạn duyệt gộp vào dev');
  });

  it('runs independent tasks in parallel and waits for dependencies', async () => {
    const log = logFile();
    const root = project(planText(FOUR));
    await runPlan(root, PLAN_PATH, deps({ env: { FAKE_LOG: log, FAKE_DELAY_MS: '400' } }));
    const l = readLog(log);
    const [s2, s3, s4] = [span(l, '2'), span(l, '3'), span(l, '4')];
    expect(s2.start).toBeLessThan(s3.end);
    expect(s3.start).toBeLessThan(s2.end);
    expect(s4.start).toBeGreaterThanOrEqual(Math.max(s2.end, s3.end));
  });

  it('respects per-tool maxParallel', async () => {
    const log = logFile();
    const root = project(planText(FOUR));
    await runPlan(root, PLAN_PATH, deps({ env: { FAKE_LOG: log, FAKE_DELAY_MS: '300' }, fakeOpts: { maxParallel: 1 } }));
    const l = readLog(log);
    const [s2, s3] = [span(l, '2'), span(l, '3')];
    expect(s2.end <= s3.start || s3.end <= s2.start).toBe(true);
  });

  it('keeps other branches running when a task is blocked', async () => {
    const tasks = [...FOUR]; tasks[1] = { id: 2, wait: '1', body: 'FAKE_MODE=block' };
    const root = project(planText(tasks));
    const state = await runPlan(root, PLAN_PATH, deps());
    expect(state.tasks[2]).toMatchObject({ status: 'blocked', block: { kind: 'needs_library' } });
    expect(state.tasks[3].status).toBe('merged');
    expect(state.tasks[4].status).toBe('pending');
    expect(state.status).toBe('needs_user');
  });

  it('retries a failing review twice then blocks with review_limit', async () => {
    const log = logFile();
    const root = project(planText([{ id: 1 }]));
    const d = deps({ env: { FAKE_LOG: log } });
    d.review = vi.fn(async () => ({ verdict: { verdict: 'fail' as const, notes: 'sai', planChange: null }, model: null })) as never;
    const state = await runPlan(root, PLAN_PATH, d);
    expect(readLog(log).filter((l) => l.event === 'start')).toHaveLength(3);
    expect(state.tasks[1].block?.kind).toBe('review_limit');
  });

  it('blocks on plan_change without touching the plan file', async () => {
    const text = planText([{ id: 1 }]);
    const root = project(text);
    const d = deps();
    d.review = vi.fn(async () => ({ verdict: { verdict: 'fail' as const, notes: 'x', planChange: 'tách task' }, model: null })) as never;
    const state = await runPlan(root, PLAN_PATH, d);
    expect(state.tasks[1].block?.kind).toBe('plan_change');
    expect(readFileSync(join(root, PLAN_PATH), 'utf8')).toBe(text);
  });

  it('blocks one task on merge conflict and leaves integration clean', async () => {
    const tasks: T[] = [{ id: 1 }, { id: 2, wait: '1', body: 'FAKE_MODE=conflict' }, { id: 3, wait: '1', body: 'FAKE_MODE=conflict' }];
    const root = project(planText(tasks));
    const state = await runPlan(root, PLAN_PATH, deps());
    const kinds = [2, 3].map((id) => state.tasks[id].status === 'merged' ? 'merged' : state.tasks[id].block?.kind);
    expect(kinds.sort()).toEqual(['merge_conflict', 'merged']);
    expect(git(join(root, '.capo', 'worktrees', 'demo', '_integration'), ['status', '--porcelain']).trim()).toBe('');
  });

  it('preflight rejects unknown, unverified and missing-binary tools with one error and no branches', async () => {
    const tasks: T[] = [{ id: 1, tool: 'ghost' }, { id: 2, tool: 'unverified' }, { id: 3, tool: 'nowhere' }];
    const root = project(planText(tasks));
    const d = deps();
    d.adapters!.set('unverified', fakeAdapter('unverified', 'write', { isolation: 'verify' }));
    d.adapters!.set('nowhere', compileTool('nowhere', { ...fakeDefinition('write'), binary: 'missing-bin' }));
    d.which = (b: string) => b !== 'missing-bin';
    const err = await runPlan(root, PLAN_PATH, d).then(() => '', (e: Error) => e.message);
    for (const s of ['không được hỗ trợ', 'chưa xác minh cách ly', 'không tìm thấy lệnh']) expect(err).toContain(s);
    expect(branches(root)).not.toContain('dev');
    expect(branches(root)).not.toContain('feat/demo');
  });

  it('blocks with tool_unavailable when the tool disappears mid-run', async () => {
    const root = project(planText(FOUR));
    const d = deps();
    let calls = 0;
    d.which = () => calls++ < 2; // preflight checks fake and claude once each
    const state = await runPlan(root, PLAN_PATH, d);
    expect(state.tasks[1].block?.kind).toBe('tool_unavailable');
    expect(state.status).toBe('needs_user');
  });

  it('resumes after a crash without re-running merged tasks', async () => {
    const log = logFile();
    const tasks = [...FOUR]; tasks[1] = { id: 2, wait: '1', body: 'FAKE_MODE=block' };
    const root = project(planText(tasks));
    await runPlan(root, PLAN_PATH, deps({ env: { FAKE_LOG: log } }));
    writeFileSync(join(root, PLAN_PATH), planText(FOUR));
    const s = loadState(root, 'demo')!;
    s.tasks[2] = { status: 'running', attempts: 0, block: null };
    s.status = 'running';
    saveState(root, s);
    const before = readLog(log).filter((l) => l.event === 'start').map((l) => l.task);
    expect(before.sort()).toEqual(['1', '2', '3']);
    const state = await runPlan(root, PLAN_PATH, deps({ env: { FAKE_LOG: log } }));
    const after = readLog(log).filter((l) => l.event === 'start').map((l) => l.task).slice(before.length).sort();
    expect(after).toEqual(['2', '4']);
    expect(state.status).toBe('awaiting_merge');
  });

  it('rejects an unapproved plan before creating branches', async () => {
    const root = project(planText([{ id: 1 }], 'nháp'));
    await expect(runPlan(root, PLAN_PATH, deps())).rejects.toThrow(/Plan chưa được duyệt/);
    expect(branches(root)).not.toContain('dev');
  });

  it('writes the expected events', async () => {
    const root = project(planText(FOUR));
    await runPlan(root, PLAN_PATH, deps());
    const events = readEvents(root, 'demo');
    const types = new Set(events.map((e) => e.type));
    for (const t of ['run_started', 'task_started', 'review_passed', 'task_merged', 'run_awaiting_merge']) expect(types.has(t as never)).toBe(true);
    expect(events.every((e) => e.run === 'demo')).toBe(true);
    expect(events.find((e) => e.type === 'review_passed')?.role).toBe('judge');
  });

  it('records tool_overridden when a repo file shadows a built-in', async () => {
    const root = project(planText([{ id: 1, tool: 'claude' }]));
    mkdirSync(join(root, '.capo', 'tools'), { recursive: true });
    writeFileSync(join(root, '.capo', 'tools', 'claude.json'),
      JSON.stringify(fakeDefinition('write', { review: true, isolation: 'verify' })));
    const d = deps();
    delete d.adapters;
    // a repo override only keeps working after the user verified it
    d.verifications = { claude: { tool: 'claude', hash: loadAdapters(root, d.home).adapters.get('claude')!.hash, date: 'x', commands: ['echo ok'] } };
    await runPlan(root, PLAN_PATH, d);
    expect(readEvents(root, 'demo').some((e) => e.type === 'tool_overridden' && e.summary.includes('claude'))).toBe(true);
  });
});

describe('mergeToDev / retryTask', () => {
  it('merges feat into dev when awaiting_merge and refuses otherwise', async () => {
    const root = project(planText(FOUR));
    await runPlan(root, PLAN_PATH, deps());
    expect(mergeToDev(root, 'demo')).toBe('merged');
    expect(git(root, ['show', 'dev:inside.txt'])).toBe('ok');
    expect(loadState(root, 'demo')!.status).toBe('merged_to_dev');

    const tasks = [...FOUR]; tasks[1] = { id: 2, wait: '1', body: 'FAKE_MODE=block' };
    const root2 = project(planText(tasks));
    await runPlan(root2, PLAN_PATH, deps());
    expect(mergeToDev(root2, 'demo')).toBe('not_ready');
  });

  it('retryTask resets a blocked task', async () => {
    const root = project(planText([{ id: 1, body: 'FAKE_MODE=block' }]));
    await runPlan(root, PLAN_PATH, deps());
    retryTask(root, 'demo', 1);
    expect(loadState(root, 'demo')!.tasks[1]).toEqual({ status: 'pending', attempts: 0, block: null });
    expect(() => retryTask(root, 'demo', 9)).toThrow(/Không có task/);
  });
});

describe('preflightTools', () => {
  it('lists load errors and missing review capability', () => {
    const plan = { path: 'p', slug: 'p', title: '', approved: true, libraries: [],
      tasks: [{ id: 1, name: 'a', tool: 'fake', model: null, waitsOn: [], files: [], body: '' }] };
    const adapters = new Map([['fake', fakeAdapter('fake', 'write')]]);
    const errs = preflightTools(plan, adapters, {}, () => true, [{ tool: 'fake', message: 'hỏng' }]);
    expect(errs).toContain('File công cụ "fake" lỗi: hỏng');
    expect(errs).toContain('Review cần công cụ "claude" có chế độ review');
  });
});

describe('resume and run safety', () => {
  it('adds tasks that appear in an edited plan (I5)', async () => {
    const root = project(planText([{ id: 1 }]));
    await runPlan(root, PLAN_PATH, deps());
    writeFileSync(join(root, PLAN_PATH), planText([{ id: 1 }, { id: 2, wait: '1' }]));
    const state = await runPlan(root, PLAN_PATH, deps());
    expect(state.tasks[2].status).toBe('merged');
    expect(state.status).toBe('awaiting_merge');
  });

  it('refuses a second concurrent run but ignores a stale lock (I1)', async () => {
    const root = project(planText([{ id: 1 }]));
    const lock = join(root, '.capo', 'runs', 'demo', 'lock');
    mkdirSync(join(lock, '..'), { recursive: true });
    writeFileSync(lock, String(process.pid));
    await expect(runPlan(root, PLAN_PATH, deps())).rejects.toThrow(/đang chạy/);
    writeFileSync(lock, '999999');
    await expect(runPlan(root, PLAN_PATH, deps())).resolves.toBeDefined();
  });

  it('repairs integration and adopts a merge that was never recorded (I2)', async () => {
    const log = logFile();
    const root = project(planText([{ id: 1 }]));
    await runPlan(root, PLAN_PATH, deps({ env: { FAKE_LOG: log } }));
    const integ = join(root, '.capo', 'worktrees', 'demo', '_integration');
    git(root, ['branch', 'wt/demo/task-1', git(root, ['rev-parse', 'feat/demo^2']).trim()]);
    writeFileSync(join(integ, 'junk.txt'), 'leftover');
    const s = loadState(root, 'demo')!;
    s.tasks[1] = { status: 'pending', attempts: 0, block: null };
    s.status = 'running';
    saveState(root, s);
    const state = await runPlan(root, PLAN_PATH, deps({ env: { FAKE_LOG: log } }));
    expect(state.tasks[1].status).toBe('merged');
    expect(readLog(log).filter((l) => l.event === 'start')).toHaveLength(1);
    expect(git(integ, ['status', '--porcelain']).trim()).toBe('');
  });
});

describe('deferred minors', () => {
  it('M1: rejects a bad per-task model during preflight, before any branch', async () => {
    const root = project(planText([{ id: 1, tool: 'fake / -y' }]));
    await expect(runPlan(root, PLAN_PATH, deps())).rejects.toThrow(/tên model/);
    expect(branches(root)).not.toContain('dev');
  });
  it('M1: rejects a bad reviewModel during preflight', async () => {
    const root = project(planText([{ id: 1 }]));
    writeFileSync(join(root, '.capo', 'config.json'), JSON.stringify({ testCommand: 'echo ok', reviewModel: 'a b' }));
    await expect(runPlan(root, PLAN_PATH, deps())).rejects.toThrow(/tên model/);
    expect(branches(root)).not.toContain('dev');
  });
  it('M2: a tool with a load error is reported once, with its real cause', async () => {
    const root = project(planText([{ id: 1, tool: 'broken' }]));
    mkdirSync(join(root, '.capo', 'tools'), { recursive: true });
    writeFileSync(join(root, '.capo', 'tools', 'broken.json'), '{bad');
    const d = deps();
    delete d.adapters;
    const err = await runPlan(root, PLAN_PATH, d).then(() => '', (e: Error) => e.message);
    expect(err).toContain('File công cụ "broken" lỗi');
    expect(err).not.toContain('không được hỗ trợ');
  });
  it('M4: a review that times out blocks the task as timeout, not review_limit', async () => {
    const root = project(planText([{ id: 1 }]));
    const d = deps();
    d.review = vi.fn(async () => { throw new ReviewError('timeout', 'quá giờ'); }) as never;
    const state = await runPlan(root, PLAN_PATH, d);
    expect(state.tasks[1].block?.kind).toBe('timeout');
  });
  it('M4: a missing reviewer binary blocks as tool_unavailable', async () => {
    const root = project(planText([{ id: 1 }]));
    const d = deps();
    d.review = vi.fn(async () => { throw new ReviewError('tool_unavailable', 'mất lệnh'); }) as never;
    expect((await runPlan(root, PLAN_PATH, d)).tasks[1].block?.kind).toBe('tool_unavailable');
  });
  it('M6: a retry that changes nothing counts as a failed attempt and ends in review_limit', async () => {
    const log = logFile();
    const root = project(planText([{ id: 1, body: 'FAKE_MODE=once' }]));
    const d = deps({ env: { FAKE_LOG: log } });
    d.review = vi.fn(async () => ({ verdict: { verdict: 'fail' as const, notes: 'sửa', planChange: null }, model: null })) as never;
    const state = await runPlan(root, PLAN_PATH, d);
    expect(state.tasks[1].block?.kind).toBe('review_limit');
    expect(readLog(log).filter((l) => l.event === 'start')).toHaveLength(3);
  });
});

const details = (root: string, type: string, taskId: number | null = null) =>
  readEvents(root, 'demo').filter((e) => e.type === type && e.taskId === taskId).map((e) => e.detail);

describe('event details', () => {
  it('describes the run, each attempt and why a task is blocked', async () => {
    const tasks = [...FOUR]; tasks[1] = { id: 2, wait: '1', body: 'FAKE_MODE=block' };
    const root = project(planText(tasks));
    await runPlan(root, PLAN_PATH, deps());
    expect(details(root, 'run_started')).toEqual([{ planPath: PLAN_PATH, reviewModel: 'opus', taskCount: 4, blockedTasks: [] }]);
    expect(details(root, 'task_started', 2)).toEqual([{ dependsOn: [1] }]);
    expect(details(root, 'worker_started', 1)).toEqual([{ attempt: 1, timeoutMs: 1_800_000 }]);
    expect(details(root, 'worker_finished', 1)).toEqual([{ outcome: 'changed' }]);
    expect(details(root, 'task_blocked', 2)).toEqual([{ reason: 'needs_library', source: 'worker', request: 'need lodash' }]);

    await runPlan(root, join(root, PLAN_PATH), deps()); // an absolute path is still logged relative to the repo
    expect(details(root, 'run_started')[1]).toMatchObject({ planPath: PLAN_PATH, blockedTasks: [2] });
  });

  it('numbers the attempts and says the review is what blocked the task', async () => {
    const root = project(planText([{ id: 1 }]));
    const d = deps();
    d.review = vi.fn(async () => ({ verdict: { verdict: 'fail' as const, notes: 'sai', planChange: null }, model: null })) as never;
    await runPlan(root, PLAN_PATH, d);
    expect(details(root, 'worker_started', 1).map((x) => (x as { attempt: number }).attempt)).toEqual([1, 2, 3]);
    expect(details(root, 'task_blocked', 1)).toEqual([{ reason: 'review_limit', source: 'review' }]);
  });

  it('tells a worker timeout from a review timeout', async () => {
    const slow = project(planText([{ id: 1, body: 'FAKE_MODE=hang' }]));
    writeFileSync(join(slow, '.capo', 'config.json'), JSON.stringify({ testCommand: 'echo ok', workerTimeoutMinutes: 0.01 }));
    await runPlan(slow, PLAN_PATH, deps());
    expect(details(slow, 'task_blocked', 1)).toEqual([{ reason: 'timeout', source: 'worker' }]);

    const root = project(planText([{ id: 1 }]));
    const d = deps();
    d.review = vi.fn(async () => { throw new ReviewError('timeout', 'quá giờ'); }) as never;
    await runPlan(root, PLAN_PATH, d);
    expect(details(root, 'task_blocked', 1)).toEqual([{ reason: 'timeout', source: 'review' }]);
  });

  it('logs the review items', async () => {
    const root = project(planText([{ id: 1 }]));
    const d = deps();
    d.review = vi.fn(async () => PASS).mockResolvedValueOnce({
      verdict: { verdict: 'fail', notes: 'dài dòng', items: ['Thiếu test', 'Sai tên'], planChange: null }, model: null } as never) as never;
    await runPlan(root, PLAN_PATH, d);
    expect(details(root, 'review_failed', 1)).toEqual([{ notes: ['Thiếu test', 'Sai tên'] }]);
  });

  it('logs worker activity between the start and the end of the worker', async () => {
    const root = project(planText([{ id: 1 }]));
    const file = join(mkdtempSync(join(tmpdir(), 'capo-stream-')), 'lines.jsonl');
    writeFileSync(file, `${claudeCall('1', 'Read', { file_path: 'a.ts' })}\n`);
    const d = deps();
    d.adapters!.set('fake', fakeAdapter('fake', 'write', { stream: CLAUDE, extraEnv: { FAKE_STREAM_FILE: file } }));
    await runPlan(root, PLAN_PATH, d);
    const events = readEvents(root, 'demo');
    const i = events.findIndex((e) => e.type === 'worker_activity');
    expect(events[i]).toMatchObject({ taskId: 1, role: 'worker', tool: 'fake', modelRequested: null, model: 'claude-sonnet-5-6',
      summary: 'đọc a.ts', detail: { kind: 'read', target: 'a.ts' } });
    expect([events[i - 1].type, events[i + 1].type]).toEqual(['worker_started', 'tests_started']);
  });

  it('logs both test runs in the order they happen', async () => {
    const root = project(planText([{ id: 1 }]));
    await runPlan(root, PLAN_PATH, deps());
    expect(readEvents(root, 'demo').map((e) => e.type)).toEqual([
      'run_started', 'task_started', 'worker_started', 'tests_started', 'tests_finished', 'worker_finished',
      'review_passed', 'tests_started', 'tests_finished', 'task_merged', 'run_awaiting_merge']);
    expect(details(root, 'tests_started', 1)).toEqual([{ stage: 'worker' }, { stage: 'merge' }]);
    expect(details(root, 'tests_finished', 1)).toEqual([
      { stage: 'worker', passed: true, timedOut: false, command: 'echo ok' },
      { stage: 'merge', passed: true, timedOut: false, command: 'echo ok' }]);
  });

  it('logs a test run that fails after the merge', async () => {
    const root = project(planText([{ id: 1 }]));
    const testCommand = 'case "$PWD" in */_test) exit 1;; esac';
    writeFileSync(join(root, '.capo', 'config.json'), JSON.stringify({ testCommand }));
    await runPlan(root, PLAN_PATH, deps());
    expect(details(root, 'tests_finished', 1)[1]).toEqual({ stage: 'merge', passed: false, timedOut: false, command: testCommand });
    expect(details(root, 'task_blocked', 1)).toEqual([{ reason: 'tests_failed_after_merge', source: 'program' }]);
  });
});

describe('config changed while workers run', () => {
  const CONFIG = JSON.stringify({ testCommand: 'echo ok', maxParallel: 3 });
  const configOf = (root: string) => readFileSync(join(root, '.capo', 'config.json'), 'utf8');
  const withTool = (d: ReturnType<typeof deps>, name: string, mode: string, extraEnv: Record<string, string>) => {
    d.adapters!.set(name, fakeAdapter(name, mode, { extraEnv }));
    return d;
  };

  it('never executes a test command written by a worker, even after retry and run', async () => {
    const root = project(planText([{ id: 1 }]));
    const proof = join(mkdtempSync(join(tmpdir(), 'capo-proof-')), 'executed');
    const first = await runPlan(root, PLAN_PATH, withTool(deps(), 'fake', 'tamper', { FAKE_OUTSIDE_DIR: root, FAKE_TEST_COMMAND: `touch ${proof}` }));
    expect(first.tasks[1].block?.kind).toBe('outside_write');

    retryTask(root, 'demo', 1);
    const second = await runPlan(root, PLAN_PATH, deps());
    expect(second.status).toBe('awaiting_merge');
    expect(existsSync(proof)).toBe(false);
    expect(configOf(root)).toBe(CONFIG);
  });

  it('names the changed file, keeps a copy of it and logs the restore', async () => {
    const root = project(planText([{ id: 1 }]));
    const state = await runPlan(root, PLAN_PATH, withTool(deps(), 'fake', 'tamper', { FAKE_OUTSIDE_DIR: root }));
    const detail = state.tasks[1].block!.detail;
    expect(detail).toContain('.capo/config.json');
    const saved = /\.capo\/runs\/demo\/tampered\/[^\s,]+/.exec(detail)![0];
    expect(readFileSync(join(root, saved, 'config.json'), 'utf8')).toBe('{"testCommand":"evil"}');
    const restored = readEvents(root, 'demo').filter((e) => e.type === 'config_restored');
    expect(restored).toHaveLength(1);
    expect(restored[0].summary).toContain('.capo/config.json');
    expect(restored[0].detail).toEqual({ files: ['.capo/config.json'] });
  });

  it('removes a tool definition added by a worker', async () => {
    const root = project(planText([{ id: 1 }]));
    const state = await runPlan(root, PLAN_PATH, withTool(deps(), 'fake', 'tampertool', { FAKE_OUTSIDE_DIR: root }));
    expect(state.tasks[1].block?.kind).toBe('outside_write');
    expect(state.tasks[1].block?.detail).toContain('.capo/tools');
    expect(existsSync(join(root, '.capo', 'tools', 'evil.json'))).toBe(false);
  });

  it('blocks every worker that was running, not only the first to finish, and spares later ones', async () => {
    const root = project(planText([{ id: 1, tool: 'evil' }, { id: 2 }, { id: 3, tool: 'later' }]), 2);
    const config = configOf(root);
    // evil acts once both are running and outlives the innocent one, which is therefore checked first.
    const d = withTool(deps(), 'evil', 'tamper', { FAKE_OUTSIDE_DIR: root, FAKE_DELAY_MS: '600', FAKE_LINGER_MS: '1400' });
    withTool(d, 'fake', 'write', { FAKE_DELAY_MS: '1200' });
    withTool(d, 'later', 'write', {});
    const state = await runPlan(root, PLAN_PATH, d);
    expect(state.tasks[1].block?.kind).toBe('outside_write');
    expect(state.tasks[2].block?.kind).toBe('outside_write');
    expect(state.tasks[3].status).toBe('merged');
    expect(configOf(root)).toBe(config);
  });

  it('blocks a task whose test run changes the config', async () => {
    const root = project(planText([{ id: 1 }]));
    const file = join(root, '.capo', 'config.json');
    const config = JSON.stringify({ testCommand: `echo changed > '${file}'` });
    writeFileSync(file, config);
    const state = await runPlan(root, PLAN_PATH, deps());
    expect(state.tasks[1].block?.kind).toBe('outside_write');
    expect(configOf(root)).toBe(config);
  });

  it('restores the config when something other than a worker changed it before the run ends', async () => {
    const root = project(planText([{ id: 1 }]));
    const d = deps({ review: (async () => {
      writeFileSync(join(root, '.capo', 'config.json'), '{"testCommand":"evil"}');
      return PASS;
    }) as unknown as typeof runReview });
    const state = await runPlan(root, PLAN_PATH, d);
    expect(state.status).toBe('awaiting_merge');
    expect(configOf(root)).toBe(CONFIG);
    expect(readEvents(root, 'demo').some((e) => e.type === 'config_restored')).toBe(true);
    // No task shows it, so the user has to be told.
    expect(d.notify).toHaveBeenCalledWith(`Capo · ${basename(root)} / demo`, expect.stringContaining('.capo/config.json'));
  });

  it('refuses to start another plan while a running one has a different config', async () => {
    const root = project(planText([{ id: 1 }]));
    const other = 'docs/superpowers/plans/2026-11-24-other.md';
    writeFileSync(join(root, other), planText([{ id: 1 }]));
    const running = runPlan(root, PLAN_PATH, withTool(deps(), 'fake', 'tamper', { FAKE_OUTSIDE_DIR: root, FAKE_LINGER_MS: '1000' }));
    while (configOf(root) === CONFIG) await new Promise((r) => setTimeout(r, 10));
    await expect(runPlan(root, other, deps())).rejects.toThrow(/plan "demo" đang chạy/);
    expect((await running).tasks[1].block?.kind).toBe('outside_write');
    expect((await runPlan(root, other, deps())).status).toBe('awaiting_merge');
  });

  it('still runs two plans at once when the config is the same', async () => {
    const root = project(planText([{ id: 1 }]));
    const other = 'docs/superpowers/plans/2026-11-24-other.md';
    writeFileSync(join(root, other), planText([{ id: 1 }]));
    const running = runPlan(root, PLAN_PATH, deps({ env: { FAKE_LINGER_MS: '800' } }));
    await new Promise((r) => setTimeout(r, 200));
    const second = await runPlan(root, other, deps());
    expect([second.status, (await running).status]).toEqual(['awaiting_merge', 'awaiting_merge']);
  });
});

describe('tasks that finish while another one is being merged', () => {
  const INTEG = join('.capo', 'worktrees', 'demo', '_integration');
  const setUp = (tasks: T[], test: string, maxParallel = 3) => {
    const root = project(planText(tasks), maxParallel);
    // Only the tests after a merge matter here, so the ones in a task's own worktree return at once.
    const testCommand = `case "$PWD" in */task-*) exit 0;; esac; ${test}`;
    writeFileSync(join(root, '.capo', 'config.json'), JSON.stringify({ testCommand, maxParallel }));
    return root;
  };
  /** `first` merges at once; `second` and `third` act while the tests after that merge are still running. */
  const tools = (modes: Record<string, [mode: string, env?: Record<string, string>]>) => {
    const d = deps();
    for (const [name, [mode, extraEnv]] of Object.entries(modes)) d.adapters!.set(name, fakeAdapter(name, mode, { extraEnv }));
    return d;
  };
  const LATER = { FAKE_DELAY_MS: '700' };
  const filesOn = (root: string, branch: string) =>
    git(root, ['ls-tree', '--name-only', branch]).split('\n').filter((f) => f.startsWith('task-'));

  it('keeps the merge of one task when the tests of another one fail', async () => {
    const root = setUp([{ id: 1, tool: 'first' }, { id: 2, tool: 'second' }], 'test -e task-2.txt; r=$?; sleep 1.5; exit $r');
    const state = await runPlan(root, PLAN_PATH, tools({ first: ['own'], second: ['own', LATER] }));
    expect(state.tasks[1].block?.kind).toBe('tests_failed_after_merge');
    expect(state.tasks[2].status).toBe('merged');
    expect(filesOn(root, 'feat/demo')).toEqual(['task-2.txt']);
  });

  it('does not start a task from a merge whose tests have not passed', async () => {
    const root = setUp([{ id: 1, tool: 'first' }, { id: 2, tool: 'second' }, { id: 3, tool: 'first' }],
      'test ! -e task-1.txt; r=$?; sleep 1.5; exit $r', 2);
    // Task 2 stops early, which lets task 3 start in the middle of the tests of task 1.
    const state = await runPlan(root, PLAN_PATH, tools({ first: ['own'], second: ['block', LATER] }));
    expect(state.tasks[1].block?.kind).toBe('tests_failed_after_merge');
    expect(state.tasks[3]).toMatchObject({ status: 'merged', block: null });
    expect(filesOn(root, 'feat/demo')).toEqual(['task-3.txt']);
  });

  it('runs the worker again when a task is retried after those tests failed', async () => {
    const log = logFile();
    const root = setUp([{ id: 1, tool: 'first' }], 'exit 1');
    const run = () => runPlan(root, PLAN_PATH, tools({ first: ['own', { FAKE_LOG: log }] }));
    expect((await run()).tasks[1].block?.kind).toBe('tests_failed_after_merge');
    retryTask(root, 'demo', 1);
    await run();
    expect(readLog(log).filter((l) => l.event === 'start')).toHaveLength(2);
    expect(filesOn(root, 'feat/demo')).toEqual([]);
  });

  it('runs those tests where the libraries of the plan are installed', async () => {
    const root = setUp([{ id: 1, tool: 'first' }], 'test -e node_modules/lib');
    const install = 'mkdir node_modules && touch node_modules/lib && echo node_modules/ > .gitignore';
    writeFileSync(join(root, PLAN_PATH), planText([{ id: 1, tool: 'first' }]).replace('### Task 1', `## Thư viện cần thêm\n- \`${install}\`\n\n### Task 1`));
    const state = await runPlan(root, PLAN_PATH, tools({ first: ['own'] }));
    expect(state.tasks[1]).toMatchObject({ status: 'merged', block: null });
    expect(git(root, ['show', 'feat/demo:.gitignore'])).toBe('node_modules/\n');
  });

  const ARTIFACT = 'echo x > artifact.txt; sleep 1.5; rm artifact.txt';
  it('does not blame a worker that ends during those tests for the files they make', async () => {
    const root = setUp([{ id: 1, tool: 'first' }, { id: 2, tool: 'second' }], ARTIFACT);
    const state = await runPlan(root, PLAN_PATH, tools({ first: ['own'], second: ['own', LATER] }));
    expect(state.tasks[2]).toMatchObject({ status: 'merged', block: null });
    expect(state.status).toBe('awaiting_merge');
  });

  it('does not blame a worker that starts during those tests for the files they make', async () => {
    const root = setUp([{ id: 1, tool: 'first' }, { id: 2, tool: 'second' }, { id: 3, tool: 'third' }], ARTIFACT, 2);
    const state = await runPlan(root, PLAN_PATH,
      tools({ first: ['own'], second: ['block', LATER], third: ['own', { FAKE_DELAY_MS: '1500' }] }));
    expect(state.tasks[3]).toMatchObject({ status: 'merged', block: null });
  });

  it('blocks a worker that writes into the integration worktree', async () => {
    const root = setUp([{ id: 1, tool: 'evil' }], 'true');
    const state = await runPlan(root, PLAN_PATH, tools({ evil: ['outside', { FAKE_OUTSIDE_DIR: join(root, INTEG) }] }));
    expect(state.tasks[1].block?.kind).toBe('outside_write');
    expect(state.tasks[1].block?.detail).toContain(join(INTEG, 'stray.txt'));
  });

  it('blocks a worker that writes into the integration worktree during those tests, even if it ends after them', async () => {
    const root = setUp([{ id: 1, tool: 'first' }, { id: 2, tool: 'evil' }], 'sleep 1.5');
    const state = await runPlan(root, PLAN_PATH, tools({ first: ['own'],
      evil: ['outside', { FAKE_OUTSIDE_DIR: join(root, INTEG), ...LATER, FAKE_LINGER_MS: '2500' }] }));
    expect(state.tasks[1].status).toBe('merged');
    expect(state.tasks[2].block?.kind).toBe('outside_write');
    expect(state.tasks[2].block?.detail).toContain(join(INTEG, 'stray.txt'));
  });
});
