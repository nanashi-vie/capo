import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runDir, type BlockKind } from './store.js';

export type EventType =
  | 'run_started' | 'libraries_installed' | 'task_started' | 'worker_finished'
  | 'review_passed' | 'review_failed' | 'task_merged' | 'task_blocked' | 'run_awaiting_merge'
  | 'run_needs_user' | 'run_merged_to_dev' | 'tool_overridden' | 'config_restored'
  | 'worker_started' | 'worker_activity' | 'tests_started' | 'tests_finished';

export type ActivityKind = 'read' | 'edit' | 'test' | 'command';
export type TestOutcome = 'pass' | 'fail' | 'unknown';
/** `worker`: right after a worker, in its worktree. `merge`: after a trial merge. */
export type TestStage = 'worker' | 'merge';
export type WorkerOutcome = 'changed' | 'no_changes' | 'blocked' | 'timeout' | 'error' | 'outside_write';
export type BlockSource = 'worker' | 'review' | 'program';

/** What `detail` holds, for the events that have one. */
export interface EventDetails {
  run_started: { planPath: string; reviewModel: string; taskCount: number; blockedTasks: number[] };
  task_started: { dependsOn: number[] };
  worker_started: { attempt: number; timeoutMs: number };
  worker_activity: { kind: ActivityKind; target: string | null; count?: number; outcome?: TestOutcome };
  worker_finished: { outcome: WorkerOutcome };
  tests_started: { stage: TestStage };
  tests_finished: { stage: TestStage; passed: boolean; timedOut: boolean; command: string };
  review_failed: { notes: string[] };
  task_blocked: { reason: BlockKind; source: BlockSource; request?: string };
  config_restored: { files: string[] };
}

export interface CapoEvent {
  ts: string;
  run: string;
  type: EventType;
  taskId: number | null;
  role: 'program' | 'worker' | 'judge';
  tool: string | null;
  modelRequested: string | null;
  model: string | null;
  summary: string;
  /** See EventDetails. Logs written before it existed have none. */
  detail?: object;
}

function logFile(repoRoot: string, slug: string): string {
  return join(runDir(repoRoot, slug), 'events.jsonl');
}

export function appendEvent(repoRoot: string, e: Omit<CapoEvent, 'ts'>): void {
  mkdirSync(runDir(repoRoot, e.run), { recursive: true });
  const event: CapoEvent = { ts: new Date().toISOString(), ...e };
  appendFileSync(logFile(repoRoot, e.run), JSON.stringify(event) + '\n');
}

export function readEvents(repoRoot: string, slug: string): CapoEvent[] {
  const file = logFile(repoRoot, slug);
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').filter((l) => l.trim() !== '')
    .map((l) => JSON.parse(l) as CapoEvent);
}
