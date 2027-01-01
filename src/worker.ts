import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ActivityLog, type Activity } from './activity.js';
import type { Adapter, Invocation, WorkerJob } from './adapters/types.js';
import { changedFiles, commitAll, dirtySnapshot, git } from './git.js';
import { describeIncidents, type ConfigGuard } from './guard.js';
import { BLOCKED_MARKER } from './paths.js';
import type { Plan, PlanTask } from './plan/parse.js';
import type { WorkerOutcome } from './state/events.js';
import type { BlockKind } from './state/store.js';

export interface RunResult { code: number | null; stdout: string; stderr: string; timedOut: boolean }

const liveGroups = new Set<number>();

/** Kill every worker process group that is still running (used on Ctrl-C / SIGTERM). */
export function killAllChildren(): void {
  for (const pid of liveGroups) {
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {
      // already gone
    }
  }
  liveGroups.clear();
}

/** Synchronous clean-up to run when capo itself is interrupted, after its workers have been killed. */
export const interruptHooks = new Set<() => void>();

let handlersInstalled = false;
export function installSignalHandlers(): void {
  if (handlersInstalled) return;
  handlersInstalled = true;
  for (const sig of ['SIGINT', 'SIGTERM'] as const) {
    process.once(sig, () => {
      killAllChildren();
      for (const hook of interruptHooks) {
        try {
          hook();
        } catch (err) {
          console.error((err as Error).message);
        }
      }
      process.exit(sig === 'SIGINT' ? 130 : 143);
    });
  }
}

export function runShell(command: string, cwd: string, timeoutMs: number): Promise<RunResult> {
  return runInvocation({ cmd: '/bin/sh', args: ['-c', command], env: {} }, cwd, timeoutMs);
}

/** `onLine` gets each line of stdout as it comes; it is for reporting only, so its errors are ignored. */
export function runInvocation(
  inv: Invocation, cwd: string, timeoutMs: number, onLine?: (line: string) => void,
): Promise<RunResult> {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;
    let partial = '';
    const report = (line: string) => {
      try {
        onLine?.(line);
      } catch {
        // the worker matters more than its log
      }
    };
    const finish = (code: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (child.pid) liveGroups.delete(child.pid);
      resolve({ code, stdout, stderr, timedOut });
    };
    const child = spawn(inv.cmd, inv.args, {
      cwd, env: { ...process.env, ...inv.env }, stdio: ['ignore', 'pipe', 'pipe'], detached: true,
    });
    if (child.pid) liveGroups.add(child.pid);
    // Decoded by the stream, so a character that is split over two chunks stays whole.
    child.stdout.setEncoding('utf8').on('data', (d: string) => {
      stdout += d;
      if (!onLine) return;
      const lines = (partial + d).split('\n');
      partial = lines.pop()!;
      lines.forEach(report);
    });
    child.stderr.setEncoding('utf8').on('data', (d: string) => { stderr += d; });
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        process.kill(-(child.pid as number), 'SIGKILL');
      } catch {
        child.kill('SIGKILL');
      }
    }, timeoutMs);
    child.on('error', (err) => {
      stderr += err.message;
      finish(null);
    });
    child.on('close', (code) => {
      if (partial !== '') report(partial);
      finish(code);
    });
  });
}

/** The answer in the output of a tool that prints one JSON object with a `result`; null for any other output. */
export function answerOf(stdout: string): string | null {
  try {
    const { result } = JSON.parse(stdout) as { result?: unknown };
    return typeof result === 'string' ? result : null;
  } catch {
    return null;
  }
}

const MAX_REASON = 500;

/**
 * Why a tool stopped, in its own words: its last answer and stderr, or else the last plain line it printed.
 * Lines of JSON are left out, they can hold the content of files. Empty when the tool said nothing.
 */
export function exitReason(run: RunResult, readLine: Adapter['readLine']): string {
  const lines = run.stdout.split('\n').map((l) => l.trim()).filter((l) => l !== '');
  const finals = readLine ? lines.flatMap(readLine).flatMap((s) => (s.type === 'final' ? [s.text] : [])) : [];
  const said = [finals.at(-1) ?? answerOf(run.stdout) ?? '', run.stderr].map((t) => t.trim()).filter((t) => t !== '');
  if (said.length === 2) return said.map((t) => t.slice(0, (MAX_REASON - 3) / 2)).join(' | ');
  return (said[0] ?? lines.filter((l) => !/^[{}\]"]/.test(l)).at(-1) ?? '').slice(0, MAX_REASON);
}

export function buildBrief(plan: Plan, task: PlanTask, specPath: string, reviewNotes: string | null): string {
  const lines = [
    `# Việc ${task.id}: ${task.name}`,
    '',
    `Spec: ${specPath}`,
    `Plan: ${plan.path}`,
    '',
    '## Nội dung việc',
    task.body,
    '',
    '## Files liên quan',
    ...(task.files.length ? task.files.map((f) => `- ${f}`) : ['- (không nêu)']),
    '',
    '## Luật bắt buộc',
    '- Chỉ đọc và sửa file trong thư mục hiện tại (worktree của bạn).',
    '- Không cài gói, không gọi mạng, không chạy git (không commit, không push, không gộp).',
    '- Chỉ chạy các lệnh đã được cho phép.',
    `- Nếu cần quyền, cần thêm thư viện, hoặc cần đổi plan: ghi file ${BLOCKED_MARKER} ở thư mục hiện tại với nội dung`,
    '  {"kind":"needs_permission"|"needs_library"|"plan_change","detail":"<lý do>"} rồi dừng ngay.',
  ];
  if (reviewNotes) {
    lines.push('', '## Nhận xét review lần trước (cần sửa)', reviewNotes);
  }
  return lines.join('\n');
}

export interface WorkerResult {
  outcome: WorkerOutcome;
  block: { kind: BlockKind; detail: string } | null;
  stdout: string;
  model: string | null;
  testOutput: string;
}

/** What happens inside runWorker while it is still busy. */
export type WorkerEvent =
  | { type: 'activity'; activity: Activity; summary: string; model: string | null }
  | { type: 'tests_started' }
  | { type: 'tests_finished'; passed: boolean; timedOut: boolean };

const MARKER_KINDS: BlockKind[] = ['needs_permission', 'needs_library', 'plan_change'];

function readMarker(worktree: string): { kind: BlockKind; detail: string } | null {
  const file = join(worktree, BLOCKED_MARKER);
  if (!existsSync(file)) return null;
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as { kind?: string; detail?: string };
    const kind = MARKER_KINDS.includes(raw.kind as BlockKind) ? (raw.kind as BlockKind) : 'worker_error';
    return { kind, detail: String(raw.detail ?? '') };
  } catch {
    return { kind: 'worker_error', detail: `${BLOCKED_MARKER} không đọc được` };
  }
}

function hasChanges(worktree: string): boolean {
  return git(worktree, ['status', '--porcelain', '--', '.', `:(exclude)${BLOCKED_MARKER}`]).trim() !== '';
}

export async function runWorker(opts: {
  adapter: Adapter; job: WorkerJob; guardPaths: string[]; configGuard: ConfigGuard; timeoutMs: number;
  testCommand: string; commitMessage: string; onEvent?: (e: WorkerEvent) => void;
}): Promise<WorkerResult> {
  const { adapter, job, configGuard } = opts;
  // A change that is already there was not made by this worker: put it back before counting.
  configGuard.enforce();
  const earlier = configGuard.incidents.length;
  const before = dirtySnapshot(opts.guardPaths);
  const inv = adapter.build(job);
  let streamModel: string | null = null;
  const activity = new ActivityLog({
    worktree: job.worktree, testCommand: opts.testCommand,
    emit: (a, summary) => {
      try {
        opts.onEvent?.({ type: 'activity', activity: a, summary, model: streamModel });
      } catch {
        // for example a full disk: losing this entry must not cost the work
      }
    },
  });
  const { readLine } = adapter;
  const run = await runInvocation(inv, job.worktree, opts.timeoutMs, readLine ? (line) => {
    for (const signal of readLine(line)) {
      if (signal.type === 'model') streamModel = signal.model;
      else activity.accept(signal);
    }
  } : undefined);
  activity.flush();
  const outside = changedFiles(opts.guardPaths[0], before, dirtySnapshot(opts.guardPaths));
  const model = streamModel ?? adapter.actualModel(run.stdout);
  const result = (outcome: WorkerResult['outcome'], block: WorkerResult['block'] = null, testOutput = ''): WorkerResult =>
    ({ outcome, block, stdout: run.stdout, model, testOutput });

  const outsideWrite = (): WorkerResult | null => {
    configGuard.enforce();
    const incidents = configGuard.incidents.slice(earlier);
    const files = [...new Set([...outside, ...incidents.flatMap((i) => i.files)])];
    if (files.length === 0) return null;
    const restored = incidents.length > 0 ? `; ${describeIncidents(incidents)}` : '';
    return result('outside_write', {
      kind: 'outside_write', detail: `File ngoài worktree bị thay đổi khi worker đang chạy: ${files.join(', ')}${restored}`,
    });
  };

  const stray = outsideWrite();
  if (stray) return stray;
  if (run.timedOut) return result('timeout', { kind: 'timeout', detail: `Quá ${Math.round(opts.timeoutMs / 1000)} giây` });
  const marker = readMarker(job.worktree);
  if (marker) return result('blocked', marker);
  if (run.code !== 0) {
    const why = exitReason(run, readLine);
    return result('error', { kind: 'worker_error', detail: `Mã thoát ${run.code}${why && `: ${why}`}` });
  }
  if (!commitAll(job.worktree, opts.commitMessage, [BLOCKED_MARKER])) {
    return result('no_changes', { kind: 'no_changes', detail: 'Worker không sửa gì' });
  }
  opts.onEvent?.({ type: 'tests_started' });
  const tests = await runShell(opts.testCommand, job.worktree, opts.timeoutMs);
  opts.onEvent?.({ type: 'tests_finished', passed: tests.code === 0, timedOut: tests.timedOut });
  const testOutput = `${tests.stdout}${tests.stderr}`.slice(-20000);
  // The tests run code the worker wrote, so they can change the config too.
  return outsideWrite() ?? result('changed', null, testOutput);
}
