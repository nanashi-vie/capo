import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { isAssignable, loadVerifications, type Verification } from './adapters/verify.js';
import { loadAdapters } from './adapters/load.js';
import type { Adapter } from './adapters/types.js';
import { loadConfig, loadPolicy, type Config, type Policy } from './config.js';
import { installLibraries } from './deps.js';
import {
  createTaskWorktree, ensureBranches, ensureExcluded, integrationWorktree, mergeFeatIntoDev,
  mergeTaskBranch, removeTaskWorktree, resetWorktree, testWorktree, undoLastMerge, git,
} from './git.js';
import { ConfigGuard, describeIncidents } from './guard.js';
import { blockedMessage, doneMessage, notifyUser, runTitle } from './notify.js';
import { parsePlan, type Plan, type PlanTask } from './plan/parse.js';
import { validatePlan } from './plan/validate.js';
import { STATE_DIR, stateDir } from './paths.js';
import { ReviewError, runReview } from './review.js';
import { nextRunnable } from './scheduler.js';
import { runDir } from './state/store.js';
import {
  appendEvent, type BlockSource, type CapoEvent, type EventDetails, type EventType, type TestStage,
} from './state/events.js';
import {
  initState, loadState, recoverInterrupted, saveState, type BlockKind, type RunState, type TaskState,
} from './state/store.js';
import { buildBrief, installSignalHandlers, interruptHooks, runShell, runWorker } from './worker.js';

export interface RunDeps {
  review?: typeof runReview;
  notify?: typeof notifyUser;
  which?: (bin: string) => boolean;
  adapters?: Map<string, Adapter>;
  verifications?: Record<string, Verification>;
  home?: string;
}

export function defaultWhich(bin: string): boolean {
  if (bin.includes('/')) return existsSync(bin);
  try {
    execFileSync('which', [bin], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export function preflightTools(
  plan: Plan, adapters: Map<string, Adapter>, verifications: Record<string, Verification>,
  which: (bin: string) => boolean, loadErrors: { tool: string; message: string }[],
  policy?: Policy, reviewModel?: string,
): string[] {
  const errors: string[] = [];
  const tools = [...new Set([...plan.tasks.map((t) => t.tool).filter((t) => t !== ''), 'claude'])];
  for (const name of tools) {
    const err = loadErrors.find((e) => e.tool === name);
    if (err) {
      errors.push(`File công cụ "${name}" lỗi: ${err.message}`);
      continue;
    }
    const adapter = adapters.get(name);
    if (!adapter) continue; // validatePlan reports unknown tools; claude is checked below
    if (!isAssignable(adapter, verifications, policy)) {
      errors.push(`Công cụ "${name}" chưa xác minh cách ly: chạy capo tool check ${name}`);
    }
    if (!which(adapter.binary)) errors.push(`Công cụ "${name}": không tìm thấy lệnh "${adapter.binary}" trên máy`);
  }
  const claude = adapters.get('claude');
  if (!claude || !claude.hasMode('review')) errors.push('Review cần công cụ "claude" có chế độ review');
  // Dry-run the command builder so forbidden flags and bad model names fail now, not mid-run.
  const dry = { prompt: '', worktree: '/', policy: policy ?? { allowCommands: [] } };
  for (const t of plan.tasks) {
    const a = adapters.get(t.tool);
    if (!a) continue;
    try { a.build({ ...dry, mode: 'work', model: t.model }); } catch (err) { errors.push(`Task ${t.id}: ${(err as Error).message}`); }
  }
  if (claude?.hasMode('review') && reviewModel !== undefined) {
    try { claude.build({ ...dry, mode: 'review', model: reviewModel }); } catch (err) { errors.push(`Review: ${(err as Error).message}`); }
  }
  return errors;
}

function findSpecPath(markdown: string): string {
  return /\*\*Spec:\*\*\s*`?([^`\s]+)`?/.exec(markdown)?.[1] ?? '(plan không nêu spec)';
}

const BLOCK_FOR_OUTCOME: Record<string, BlockKind> = {
  timeout: 'timeout', no_changes: 'no_changes', error: 'worker_error', outside_write: 'outside_write',
};

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

const lockFile = (repoRoot: string, slug: string) => join(runDir(repoRoot, slug), 'lock');

/** Runs in this repo whose process is still alive; `config` is the fingerprint of the config they started with. */
function liveRuns(repoRoot: string): { slug: string; pid: number; config: string | null }[] {
  const root = stateDir(repoRoot, 'runs');
  if (!existsSync(root)) return [];
  return readdirSync(root).flatMap((slug) => {
    const file = lockFile(repoRoot, slug);
    if (!existsSync(file)) return [];
    const [first, config] = readFileSync(file, 'utf8').split('\n');
    const pid = Number(first);
    return Number.isInteger(pid) && pid > 0 && pidAlive(pid) ? [{ slug, pid, config: config ?? null }] : [];
  });
}

export async function runPlan(repoRoot: string, planPath: string, deps: RunDeps = {}): Promise<RunState> {
  installSignalHandlers();
  const absPlan = isAbsolute(planPath) ? planPath : resolve(repoRoot, planPath);
  const slug = parsePlan(readFileSync(absPlan, 'utf8'), planPath).slug;
  const guard = new ConfigGuard(repoRoot, join(runDir(repoRoot, slug), 'tampered'), (incident) => {
    const summary = `${incident.files.join(', ')} bị thay đổi khi đang chạy; ${describeIncidents([incident])}`;
    appendEvent(repoRoot, { run: slug, type: 'config_restored', taskId: null, role: 'program', tool: null,
      modelRequested: null, model: null, summary, detail: { files: incident.files } satisfies EventDetails['config_restored'] });
    (deps.notify ?? notifyUser)(runTitle(repoRoot, slug), summary);
  });
  for (const run of liveRuns(repoRoot)) {
    if (run.slug === slug) throw new Error(`Plan "${slug}" đang chạy (pid ${run.pid})`);
    // Either a worker of that run changed the config a moment ago, or the user did; that run will put its own version
    // back, so starting now would trust the change and then fight over it.
    if (run.config !== null && run.config !== guard.fingerprint()) {
      throw new Error(`Cấu hình ${STATE_DIR}/ đã khác lúc plan "${run.slug}" đang chạy (pid ${run.pid}) bắt đầu. Đợi plan đó xong rồi chạy lại.`);
    }
  }
  const lock = lockFile(repoRoot, slug);
  const acquire = () => {
    mkdirSync(runDir(repoRoot, slug), { recursive: true });
    writeFileSync(lock, `${process.pid}\n${guard.fingerprint()}`);
  };
  const cleanUp = () => {
    try {
      guard.enforce();
    } finally {
      rmSync(lock, { force: true });
    }
  };
  interruptHooks.add(cleanUp);
  try {
    return await runPlanLocked(repoRoot, planPath, deps, acquire, guard);
  } finally {
    interruptHooks.delete(cleanUp);
    cleanUp();
  }
}

async function runPlanLocked(
  repoRoot: string, planPath: string, deps: RunDeps, acquire: () => void, guard: ConfigGuard,
): Promise<RunState> {
  const home = deps.home ?? homedir();
  const which = deps.which ?? defaultWhich;
  const review = deps.review ?? runReview;
  const notify = deps.notify ?? notifyUser;

  // 1. Parse and validate everything before touching git or the disk.
  const absPlan = isAbsolute(planPath) ? planPath : resolve(repoRoot, planPath);
  const markdown = readFileSync(absPlan, 'utf8');
  const plan = parsePlan(markdown, planPath);
  const loaded = deps.adapters ? null : loadAdapters(repoRoot, home);
  const adapters = deps.adapters ?? loaded!.adapters;
  const loadErrors = loaded?.errors ?? [];
  const verifications = deps.verifications ?? loadVerifications(home);
  const config: Config = loadConfig(repoRoot);
  const policy: Policy = loadPolicy(repoRoot, config);
  const problems = [
    ...validatePlan(plan, [...adapters.keys(), ...loadErrors.map((e) => e.tool)]),
    ...preflightTools(plan, adapters, verifications, which, loadErrors, policy, config.reviewModel),
  ];
  if (problems.length > 0) throw new Error(`Không thể chạy plan:\n- ${problems.join('\n- ')}`);
  acquire();
  const specPath = findSpecPath(markdown);
  const slug = plan.slug;
  const featBranch = `feat/${slug}`;

  // 2. State.
  const state = loadState(repoRoot, slug) ?? initState(plan);
  if (state.status === 'merged_to_dev') return state;
  recoverInterrupted(state);
  for (const t of plan.tasks) {
    state.tasks[t.id] ??= { status: 'pending', attempts: 0, block: null };
  }
  state.status = 'running';

  // 3. Branches, shared worktrees, libraries.
  ensureExcluded(repoRoot, `${STATE_DIR}/`);
  ensureBranches(repoRoot, config.baseBranch, config.integrationBranch, featBranch);
  // feat/<slug> is checked out in `integ`. While workers run, capo changes it only in one synchronous step, and runs
  // nothing in it, so whatever else shows up there was written by a worker.
  const integ = integrationWorktree(repoRoot, slug);
  const testWt = testWorktree(repoRoot, slug);
  // A killed run can leave a half-done merge or stray files behind.
  resetWorktree(integ, 'HEAD');
  resetWorktree(testWt, featBranch);
  const moveFeatTo = (commit: string) => git(integ, ['merge', '--ff-only', commit]);
  const save = () => saveState(repoRoot, state);
  const emit = <T extends EventType>(type: T, taskId: number | null, role: CapoEvent['role'], summary: string,
    { tool = null, modelRequested = null, model = null, detail }: {
      tool?: string | null; modelRequested?: string | null; model?: string | null;
      detail?: T extends keyof EventDetails ? EventDetails[T] : never;
    } = {}) =>
    appendEvent(repoRoot, { run: slug, type, taskId, role, tool, modelRequested, model, summary, ...(detail ? { detail } : {}) });

  if (!state.librariesInstalled) {
    installLibraries(testWt, plan.libraries.map((l) => l.replace(/^\s*`|`\s*$/g, '')));
    moveFeatTo(git(testWt, ['rev-parse', 'HEAD']).trim());
    state.librariesInstalled = true;
    if (plan.libraries.length > 0) emit('libraries_installed', null, 'program', plan.libraries.join('; '));
  }
  save();
  emit('run_started', null, 'program', `Bắt đầu chạy plan ${plan.path}`, { detail: {
    planPath: relative(repoRoot, absPlan), reviewModel: config.reviewModel, taskCount: plan.tasks.length,
    blockedTasks: plan.tasks.filter((t) => state.tasks[t.id].status === 'blocked').map((t) => t.id),
  } });
  for (const o of loaded?.overridden ?? []) {
    emit('tool_overridden', null, 'program', `Công cụ "${o.tool}" bị thay bởi file ${o.by}`, { tool: o.tool });
  }

  const timeoutMs = config.workerTimeoutMinutes * 60_000;

  const afterMerge = (stage: TestStage) => (stage === 'merge' ? ' (sau khi gộp thử)' : '');
  const emitTestsStarted = (taskId: number, stage: TestStage) =>
    emit('tests_started', taskId, 'program', `Bắt đầu chạy test${afterMerge(stage)}`, { detail: { stage } });
  const emitTestsFinished = (taskId: number, stage: TestStage, passed: boolean, timedOut: boolean) =>
    emit('tests_finished', taskId, 'program', `${timedOut ? 'Test quá giờ' : passed ? 'Test qua' : 'Test hỏng'}${afterMerge(stage)}`,
      { detail: { stage, passed, timedOut, command: config.testCommand } });

  /** Returns why the task could not be merged, or null once it is on feat/<slug> and recorded. */
  const mergeAndTest = async (task: PlanTask, summary: string, model: string | null): Promise<TaskState['block']> => {
    resetWorktree(testWt, featBranch);
    if (mergeTaskBranch(testWt, `wt/${slug}/task-${task.id}`) === 'conflict') {
      return { kind: 'merge_conflict', detail: 'Gộp vào nhánh tổng bị xung đột' };
    }
    const merged = git(testWt, ['rev-parse', 'HEAD']).trim();
    emitTestsStarted(task.id, 'merge');
    const tests = await runShell(config.testCommand, testWt, timeoutMs);
    emitTestsFinished(task.id, 'merge', tests.code === 0, tests.timedOut);
    if (tests.code !== 0) {
      resetWorktree(testWt, featBranch);
      return { kind: 'tests_failed_after_merge', detail: tests.timedOut ? 'Test sau gộp quá giờ' : `${tests.stdout}${tests.stderr}`.slice(-500) };
    }
    moveFeatTo(merged);
    state.tasks[task.id].status = 'merged';
    state.tasks[task.id].block = null;
    delete state.tasks[task.id].reviewed;
    save();
    emit('task_merged', task.id, 'program', summary, { tool: task.tool, modelRequested: task.model, model });
    removeTaskWorktree(repoRoot, slug, task.id);
    return null;
  };
  // One at a time: the test worktree is shared, and each merge has to start from what the one before it left.
  let lastMerge: Promise<unknown> = Promise.resolve();
  const integrate = (...args: Parameters<typeof mergeAndTest>): ReturnType<typeof mergeAndTest> => {
    const turn = lastMerge.then(() => mergeAndTest(...args));
    lastMerge = turn.catch(() => {});
    return turn;
  };

  // Adopt tasks that passed review but were not recorded as merged before capo was stopped.
  for (const task of plan.tasks) {
    const { status, reviewed } = state.tasks[task.id];
    if (status !== 'pending') continue;
    delete state.tasks[task.id].reviewed;
    const branch = `wt/${slug}/task-${task.id}`;
    let tip: string;
    try { tip = git(repoRoot, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]).trim(); } catch { continue; }
    const mergedTips = git(repoRoot, ['log', featBranch, '--merges', '--format=%P']).split('\n').map((l) => l.split(' ')[1]);
    if (tip !== reviewed && !mergedTips.includes(tip)) continue;
    if (await integrate(task, `Đã gộp việc ${task.id} làm xong từ lần chạy trước`, null)) {
      try {
        if (git(integ, ['rev-parse', 'HEAD^2']).trim() === tip) undoLastMerge(integ);
      } catch { /* HEAD is not that merge */ }
    }
  }

  const toolLimits: Record<string, number> = {};
  for (const [name, a] of adapters) if (a.maxParallel !== null) toolLimits[name] = a.maxParallel;
  const taskWt = (id: number) => stateDir(repoRoot, 'worktrees', slug, `task-${id}`);

  const block = (task: PlanTask, kind: BlockKind, detail: string, source: BlockSource = 'program') => {
    state.tasks[task.id].status = 'blocked';
    state.tasks[task.id].block = { kind, detail };
    delete state.tasks[task.id].reviewed;
    save();
    const asks = kind === 'needs_permission' || kind === 'needs_library';
    emit('task_blocked', task.id, 'program', `${kind}: ${detail}`, { tool: task.tool, modelRequested: task.model,
      detail: { reason: kind, source, ...(asks ? { request: detail } : {}) } });
  };

  const runTask = async (task: PlanTask): Promise<void> => {
    const ts = state.tasks[task.id];
    const adapter = adapters.get(task.tool);
    if (!adapter) return block(task, 'tool_unavailable', `Công cụ "${task.tool}" không còn`);
    if (!which(adapter.binary)) return block(task, 'tool_unavailable', `Không tìm thấy lệnh "${adapter.binary}"`);
    if (!isAssignable(adapter, verifications, policy)) {
      return block(task, 'tool_unavailable', `Công cụ "${task.tool}" chưa xác minh cách ly`);
    }
    const reviewer = adapters.get('claude');
    if (!reviewer || !reviewer.hasMode('review')) return block(task, 'tool_unavailable', 'Không có công cụ review');

    const wt = createTaskWorktree(repoRoot, slug, task.id);
    if (config.setupCommand) {
      const setup = await runShell(config.setupCommand, wt, timeoutMs);
      if (setup.code !== 0) return block(task, 'worker_error', `setupCommand hỏng: ${setup.stderr.slice(0, 300)}`);
    }
    emit('task_started', task.id, 'program', `Bắt đầu việc ${task.id}: ${task.name}`,
      { tool: task.tool, modelRequested: task.model, detail: { dependsOn: task.waitsOn } });

    let notes: string | null = null;
    for (;;) {
      const attempt = ts.attempts + 1;
      emit('worker_started', task.id, 'worker', `Worker bắt đầu (lần ${attempt})`,
        { tool: task.tool, modelRequested: task.model, detail: { attempt, timeoutMs } });
      // Sibling task worktrees and the test worktree are deliberately not guarded: workers would be blamed for what
      // other workers and the tests write there.
      const result = await runWorker({
        adapter,
        job: { worktree: wt, prompt: buildBrief(plan, task, specPath, notes), model: task.model, policy, mode: 'work' },
        guardPaths: [repoRoot, integ], configGuard: guard, timeoutMs, testCommand: config.testCommand,
        commitMessage: `feat: task ${task.id} ${task.name}`,
        onEvent: (e) => {
          if (e.type === 'activity') {
            emit('worker_activity', task.id, 'worker', e.summary,
              { tool: task.tool, modelRequested: task.model, model: e.model, detail: e.activity });
          } else if (e.type === 'tests_started') emitTestsStarted(task.id, 'worker');
          else emitTestsFinished(task.id, 'worker', e.passed, e.timedOut);
        },
      });
      emit('worker_finished', task.id, 'worker', `Worker kết thúc: ${result.outcome}`,
        { tool: task.tool, modelRequested: task.model, model: result.model, detail: { outcome: result.outcome } });
      if (result.outcome === 'no_changes' && notes !== null) {
        // The retry did not address the review notes: count it as a failed attempt.
        if (ts.attempts < config.maxReviewRetries) {
          ts.attempts += 1;
          save();
          continue;
        }
        return block(task, 'review_limit', notes, 'review');
      }
      if (result.outcome === 'blocked' && result.block) return block(task, result.block.kind, result.block.detail, 'worker');
      if (result.outcome !== 'changed') {
        return block(task, BLOCK_FOR_OUTCOME[result.outcome] ?? 'worker_error', result.block?.detail ?? result.outcome, 'worker');
      }

      let verdict;
      try {
        verdict = await review({
          adapter: reviewer, worktree: wt, plan, task, specPath, featBranch, testOutput: result.testOutput,
          reviewModel: config.reviewModel, policy, timeoutMs,
        });
      } catch (err) {
        if (err instanceof ReviewError) return block(task, err.kind, err.message, 'review');
        return block(task, 'worker_error', `Review lỗi: ${(err as Error).message}`, 'review');
      }
      if (verdict.verdict.verdict === 'pass') {
        emit('review_passed', task.id, 'judge', verdict.verdict.notes || 'Review đạt',
          { tool: 'claude', modelRequested: config.reviewModel, model: verdict.model });
        ts.reviewed = git(wt, ['rev-parse', 'HEAD']).trim();
        save();
        const failure = await integrate(task, `Đã gộp việc ${task.id} vào ${featBranch}`, result.model);
        if (failure) block(task, failure.kind, failure.detail);
        return;
      }
      emit('review_failed', task.id, 'judge', verdict.verdict.notes,
        { tool: 'claude', modelRequested: config.reviewModel, model: verdict.model, detail: { notes: verdict.verdict.items } });
      if (verdict.verdict.planChange) return block(task, 'plan_change', verdict.verdict.planChange, 'review');
      if (ts.attempts < config.maxReviewRetries) {
        ts.attempts += 1;
        save();
        notes = verdict.verdict.notes;
        continue;
      }
      return block(task, 'review_limit', verdict.verdict.notes, 'review');
    }
  };

  // 4. Scheduling loop.
  const inFlight = new Map<number, Promise<void>>();
  for (;;) {
    const ready = nextRunnable(plan, state, config.maxParallel, toolLimits);
    for (const id of ready) {
      const task = plan.tasks.find((t) => t.id === id)!;
      state.tasks[id].status = 'running';
      state.tasks[id].block = null;
      save();
      const p = runTask(task).catch((err: Error) => block(task, 'worker_error', err.message)).finally(() => inFlight.delete(id));
      inFlight.set(id, p);
    }
    if (inFlight.size === 0) break;
    await Promise.race(inFlight.values());
  }

  // 6. Finish.
  const allMerged = plan.tasks.every((t) => state.tasks[t.id].status === 'merged');
  if (allMerged) {
    state.status = 'awaiting_merge';
    save();
    emit('run_awaiting_merge', null, 'program', 'Xong, chờ duyệt gộp vào dev');
    notify(runTitle(repoRoot, slug), doneMessage(plan.tasks.length));
  } else {
    state.status = 'needs_user';
    save();
    const blocked = plan.tasks.flatMap((t) => {
      const { status, block } = state.tasks[t.id];
      return status === 'blocked' && block ? [{ id: t.id, name: t.name, kind: block.kind }] : [];
    });
    emit('run_needs_user', null, 'program', blocked.map((t) => `việc ${t.id}: ${t.kind}`).join('; ') || 'Có việc không chạy được');
    notify(runTitle(repoRoot, slug), blockedMessage(blocked));
  }
  return state;
}

export function retryTask(repoRoot: string, slug: string, taskId: number): void {
  const state = loadState(repoRoot, slug);
  if (!state) throw new Error(`Chưa chạy plan "${slug}"`);
  const t = state.tasks[taskId];
  if (!t) throw new Error(`Không có task ${taskId}`);
  if (t.status === 'blocked') {
    t.status = 'pending';
    t.attempts = 0;
    t.block = null;
    saveState(repoRoot, state);
  }
}

export function mergeToDev(repoRoot: string, slug: string): 'merged' | 'conflict' | 'not_ready' {
  const state = loadState(repoRoot, slug);
  if (!state || state.status !== 'awaiting_merge') return 'not_ready';
  const config = loadConfig(repoRoot);
  const result = mergeFeatIntoDev(repoRoot, `feat/${slug}`, config.integrationBranch);
  if (result === 'merged') {
    state.status = 'merged_to_dev';
    saveState(repoRoot, state);
    appendEvent(repoRoot, { run: slug, type: 'run_merged_to_dev', taskId: null, role: 'program', tool: null,
      modelRequested: null, model: null, summary: `Đã gộp feat/${slug} vào ${config.integrationBranch}` });
  }
  return result;
}
