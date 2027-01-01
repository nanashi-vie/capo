# Thêm sự kiện cho `capo` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `events.jsonl` của `capo` ghi đủ để màn theo dõi biết worker đang đọc, sửa hay chạy test, test qua hay hỏng, review chê những gì, và task kẹt vì sao.

**Architecture:** Thêm trường `detail` có kiểu vào sự kiện và bốn loại sự kiện mới. Mỗi file định nghĩa công cụ tự mô tả cách đọc output dạng luồng (`modes.work.stream`); `src/adapters/stream.ts` biến từng dòng thành tín hiệu chung, `src/activity.ts` lọc bớt rồi ghi. Không có phần giao diện hay 3D trong plan này.

**Tech Stack:** TypeScript, Node >= 20, vitest. Không thêm thư viện nào.

**Spec:** `docs/superpowers/specs/2026-12-03-new-chafford-design.md`, mục 7 và mục 11 (bước 1).

## Global Constraints

- Không thêm thư viện chạy (runtime dependency).
- Không đổi hành vi của các sự kiện cũ: tên, thứ tự và các trường hiện có giữ nguyên. Toàn bộ 181 test hiện có vẫn đạt; chỉ sửa chỗ kiểm tra đối số `--output-format` của `agy` (Task 6) và đối tượng `Verdict` mong đợi (Task 3).
- `detail` là trường không bắt buộc. Nhật ký cũ không có nó vẫn đọc được.
- **Không ghi nội dung file, prompt hay output** vào `worker_activity`. Chỉ ghi đường dẫn và lệnh, tối đa 200 ký tự.
- Thông tin nào `capo` chưa có sẵn ở chỗ gọi thì để trống, không bịa.
- Worker không bao giờ dùng cờ bỏ qua quyền; `FORBIDDEN_FLAGS` vẫn kiểm tra toàn bộ đối số.
- Chế độ `review` giữ nguyên `--output-format json`.
- Chữ trong `summary` và thông báo lỗi là tiếng Việt, như hiện nay.
- Commit theo Conventional Commits, tiếng Anh, dòng đầu <= 72 ký tự. Không commit `prototypes/` và `.claude/launch.json`.

## Review Focus

1. **Worker chạy `npm test | tail -5`** → mã thoát là của `tail`, không phải của test. Kết quả phải là `unknown`, không được báo test qua. (Task 5)
2. **Công cụ hết phiên đăng nhập** (thoát mã 1, stderr rỗng, lý do nằm trong output) → lý do chặn phải nói vì sao; review lỗi kiểu này là `tool_unavailable`, không tính là review không đạt và không bắt worker làm lại. (Task 3, Task 5)
3. **Lệnh nhiều dòng chứa nội dung file** (`cat > a.ts <<EOF …`) → chỉ ghi dòng đầu của lệnh. (Task 5)
4. **Output có dòng hỏng, dòng lạ, hoặc chữ tiếng Việt bị cắt giữa hai lần đọc** → bỏ qua dòng không hiểu, chữ không vỡ, worker vẫn chạy xong bình thường. (Task 4, Task 5)
5. **Ghi `worker_activity` bị lỗi** (đĩa đầy, mất quyền ghi) → worker không bị hỏng vì một sự kiện phụ. (Task 5)

## File Structure

| File | Việc |
|------|------|
| `src/state/events.ts` | tên sự kiện, kiểu của `detail` cho từng sự kiện |
| `src/orchestrator.ts` | gọi `emit` với `detail`; chuyển tín hiệu của worker thành sự kiện |
| `src/worker.ts` | báo lúc test bắt đầu/kết thúc, đọc stdout theo dòng, lấy model từ luồng |
| `src/review.ts` | danh sách `items`; phân biệt công cụ lỗi với review không đạt |
| `src/adapters/stream.ts` (mới) | kiểu `StreamDef`, kiểm tra khai báo, biến một dòng thành tín hiệu |
| `src/adapters/{definition,types}.ts` | nhận `modes.work.stream`, thêm `readLine` vào `Adapter` |
| `src/activity.ts` (mới) | rút gọn đường dẫn/lệnh, nhận ra lệnh test, gộp và giãn sự kiện |
| `src/adapters/builtin/{claude,agy}.json` | đổi sang `stream-json`, khai báo `stream` |
| `README.md`, `CLAUDE.md`, `skills/capo-plan/SKILL.md` | tài liệu |

---

### Task 1: Trường `detail` và sự kiện `worker_started`

**Files:**
- Modify: `src/state/events.ts`, `src/orchestrator.ts`, `src/worker.ts` (chỉ chuyển một kiểu)
- Test: `tests/state/events.test.ts`, `tests/orchestrator.test.ts`

**Interfaces:**
- Consumes: không có.
- Produces, trong `src/state/events.ts`:

```ts
export type ActivityKind = 'read' | 'edit' | 'test' | 'command';
export type TestOutcome = 'pass' | 'fail' | 'unknown';
export type TestStage = 'worker' | 'merge';
export type WorkerOutcome = 'changed' | 'no_changes' | 'blocked' | 'timeout' | 'error' | 'outside_write';
export type BlockSource = 'worker' | 'review' | 'program';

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
```

  `EventType` thêm `'worker_started' | 'worker_activity' | 'tests_started' | 'tests_finished'`. `CapoEvent` thêm `detail?: object`. `WorkerResult['outcome']` trong `src/worker.ts` dùng `WorkerOutcome`.
- Produces, trong `runPlanLocked`:

```ts
const emit = <T extends EventType>(
  type: T, taskId: number | null, role: CapoEvent['role'], summary: string,
  more: { tool?: string | null; modelRequested?: string | null; model?: string | null;
    detail?: T extends keyof EventDetails ? EventDetails[T] : never } = {},
) => void;
const block = (task: PlanTask, kind: BlockKind, detail: string, source: BlockSource = 'program') => void;
```

- [ ] **Step 1: Tạo nhánh**

```bash
git switch -c feat/capo-events docs/match-scene-design
```

- [ ] **Step 2: Viết test**

```ts
// tests/state/events.test.ts
it('keeps detail, and still reads events without it', () => {
  appendEvent(root, base); // root và base dựng như test phía trên; base không có detail
  appendEvent(root, { ...base, type: 'task_started', taskId: 1, detail: { dependsOn: [2] } });
  const events = readEvents(root, 'demo');
  expect('detail' in events[0]).toBe(false);
  expect(events[1].detail).toEqual({ dependsOn: [2] });
});
```

```ts
// tests/orchestrator.test.ts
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

    await runPlan(root, join(root, PLAN_PATH), deps()); // đường dẫn tuyệt đối vẫn ghi dạng tương đối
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
});
```

  Trong test sẵn có `names the changed file, keeps a copy of it and logs the restore`, thêm:
  `expect(restored[0].detail).toEqual({ files: ['.capo/config.json'] });`

- [ ] **Step 3: Chạy test, phải hỏng**

Run: `npx vitest run tests/state/events.test.ts tests/orchestrator.test.ts -t "detail|attempts|timeout from|logs the restore"`
Expected: FAIL vì `detail` là `undefined` và không có `worker_started`.

- [ ] **Step 4: Viết code**

- `emit` đổi sang chữ ký trên; sửa mọi chỗ gọi. Các trường `tool`, `modelRequested`, `model` thiếu thì ghi `null`; `detail` thiếu thì không ghi khóa.
- `planPath` là đường dẫn tính từ `repoRoot` (`path.relative`), kể cả khi người dùng gõ đường dẫn tuyệt đối.
- `config_restored` phát trong `runPlan` bằng `appendEvent`, không qua `emit`; thêm `detail: { files: incident.files }` ở đó.
- `blockedTasks` là các task của plan đang ở trạng thái `blocked` lúc phát `run_started`.
- `worker_started`: phát ngay trước mỗi lần gọi `runWorker`, `role: 'worker'`, `attempt = ts.attempts + 1`, `summary` là `Worker bắt đầu (lần <attempt>)`, kèm `tool` và `modelRequested` như `worker_finished`.
- Nguồn của `block`: dấu hiệu worker để lại và mọi `outcome` khác `changed` là `'worker'`; mọi thứ ném ra từ review, `review_limit` và `plan_change` do review đề xuất là `'review'`; còn lại là `'program'`.
- `request` chỉ có khi `reason` là `needs_permission` hoặc `needs_library`, bằng đúng chuỗi `detail` của lần chặn.

- [ ] **Step 5: Chạy test và kiểm tra kiểu, phải đạt**

Run: `npx vitest run && npx tsc --noEmit`
Expected: mọi test đạt, `tsc` không báo lỗi.

- [ ] **Step 6: Commit**

```bash
git add src tests
git commit -m "feat(events): add typed details and worker_started"
```

---

### Task 2: Sự kiện `tests_started` và `tests_finished`

**Files:**
- Modify: `src/worker.ts`, `src/orchestrator.ts`
- Test: `tests/worker.test.ts`, `tests/orchestrator.test.ts`

**Interfaces:**
- Consumes: `emit`, `EventDetails` từ Task 1.
- Produces, trong `src/worker.ts`:

```ts
export type WorkerEvent =
  | { type: 'tests_started' }
  | { type: 'tests_finished'; passed: boolean; timedOut: boolean };
```

  `runWorker(opts)` nhận thêm `onEvent?: (e: WorkerEvent) => void`. Task 5 thêm một dạng nữa vào `WorkerEvent`.

- [ ] **Step 1: Viết test**

```ts
// tests/worker.test.ts, trong describe('runWorker')
it('reports its test run only when the worker changed something', async () => {
  const seen: WorkerEvent[] = [];
  await run('write', { testCommand: 'exit 1', onEvent: (e) => seen.push(e) }).promise;
  expect(seen).toEqual([{ type: 'tests_started' }, { type: 'tests_finished', passed: false, timedOut: false }]);
  const none: WorkerEvent[] = [];
  await run('none', { onEvent: (e) => none.push(e) }).promise;
  expect(none).toEqual([]);
});
```

```ts
// tests/orchestrator.test.ts, trong describe('event details')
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
```

- [ ] **Step 2: Chạy test, phải hỏng**

Run: `npx vitest run tests/worker.test.ts tests/orchestrator.test.ts -t "test run"`
Expected: FAIL, không có sự kiện test nào.

- [ ] **Step 3: Viết code**

- `runWorker` gọi `onEvent` ngay trước và ngay sau `runShell(opts.testCommand, …)`. `passed` là `code === 0`.
- `runTask` chuyển thành sự kiện với `stage: 'worker'`; `mergeAndTest` phát hai sự kiện quanh `runShell` của nó với `stage: 'merge'`. Cả hai có `role: 'program'`, `tool: null`.
- `summary`: `Bắt đầu chạy test` / `Test qua` / `Test hỏng` / `Test quá giờ`; với `stage: 'merge'` thêm ` (sau khi gộp thử)`.

- [ ] **Step 4: Chạy test và kiểm tra kiểu, phải đạt**

Run: `npx vitest run && npx tsc --noEmit`
Expected: mọi test đạt, `tsc` không báo lỗi.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat(events): log when capo runs the test command"
```

---

### Task 3: Danh sách ghi chú của review, và review bị lỗi công cụ

**Files:**
- Modify: `src/review.ts`, `src/orchestrator.ts`
- Test: `tests/review.test.ts`, `tests/orchestrator.test.ts`, `tests/fixtures/fake-tool.mjs`

**Interfaces:**
- Consumes: `emit` từ Task 1.
- Produces: `interface Verdict { verdict: 'pass' | 'fail'; notes: string; items: string[]; planChange: string | null }`. `items` luôn là mảng.

- [ ] **Step 1: Viết test**

Thêm `items: []` vào `BAD` và vào các `toEqual` sẵn có của `parseVerdict`. Trong `fake-tool.mjs`, thêm mode `autherror`: in `{"type":"result","is_error":true,"result":"Failed to authenticate: OAuth session expired"}` ra stdout rồi thoát mã 1, không in gì ra stderr; ghi tên mode vào dòng chú thích đầu file.

```ts
// tests/review.test.ts
it('reads items, and treats a malformed list as no list', () => {
  const items = (v: unknown) => parseVerdict(wrap(JSON.stringify({ verdict: 'fail', notes: 'n', items: v, planChange: null })));
  expect(items(['  Thiếu test sai mật khẩu ', '', 'x'.repeat(200)]).items).toEqual(['Thiếu test sai mật khẩu', 'x'.repeat(120)]);
  expect(items('một chuỗi')).toMatchObject({ verdict: 'fail', items: [] });
  expect(items(['a', 1]).items).toEqual([]);
});
it('asks the reviewer for items', () => {
  expect(buildReviewPrompt(plan, task, 's', 'd', 't')).toContain('"items":["<tiêu đề ngắn của từng điều cần sửa>"]');
});
it('a reviewer that exits with an error is not a failed review', async () => {
  // dựng repo và worktree như test 'runs the review mode…', adapter là fakeAdapter('fake', 'autherror', { review: true })
  await expect(promise).rejects.toMatchObject({ kind: 'tool_unavailable', message: expect.stringContaining('OAuth session expired') });
});
```

```ts
// tests/orchestrator.test.ts, trong describe('event details')
it('logs the review items', async () => {
  const d = deps(); // review trả về fail với items ['Thiếu test', 'Sai tên'] ở lần đầu, PASS ở lần sau
  // …runPlan như các test trên
  expect(details(root, 'review_failed', 1)).toEqual([{ notes: ['Thiếu test', 'Sai tên'] }]);
});
```

- [ ] **Step 2: Chạy test, phải hỏng**

Run: `npx vitest run tests/review.test.ts tests/orchestrator.test.ts -t "items|exits with an error"`
Expected: FAIL.

- [ ] **Step 3: Viết code**

- `parseVerdict`: `items` không phải mảng, hoặc có phần tử không phải chuỗi, thì là `[]`. Ngược lại: cắt khoảng trắng hai đầu, bỏ chuỗi rỗng, mỗi tiêu đề tối đa 120 ký tự. Không bao giờ đổi `verdict` vì `items` sai. Không tách `notes` để đoán ra danh sách.
- Mẫu JSON trong prompt thành:
  `{"verdict":"pass"|"fail","notes":"<như hiện nay>","items":["<tiêu đề ngắn của từng điều cần sửa>"],"planChange":<như hiện nay>}`, thêm một dòng ngay trên: `"items": mỗi điều cần sửa là một tiêu đề dưới 60 ký tự; đạt thì để [].`
- `runReview`: `run.code !== 0` (không chỉ `null`) thì ném `ReviewError('tool_unavailable', …)`. Lý do lấy từ stderr; stderr rỗng thì lấy `result` trong JSON của stdout; không có cả hai thì `mã thoát <code>`. Tối đa 300 ký tự.
- `review_failed.detail.notes` là `items`.

- [ ] **Step 4: Chạy test và kiểm tra kiểu, phải đạt**

Run: `npx vitest run && npx tsc --noEmit`
Expected: mọi test đạt, `tsc` không báo lỗi.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat(review): return note titles and report tool errors"
```

---

### Task 4: Đọc output dạng luồng theo khai báo

**Files:**
- Create: `src/adapters/stream.ts`, `tests/adapters/stream.test.ts`
- Modify: `src/adapters/definition.ts`, `src/adapters/types.ts`
- Test: `tests/adapters/definition.test.ts`

**Interfaces:**
- Consumes: `TestOutcome` từ Task 1.
- Produces, trong `src/adapters/stream.ts`:

```ts
/** Đúng một trong ba: equals, not, matches (biểu thức chính quy, chạy trên 200 ký tự đầu). */
export interface Match { path: string[]; equals?: string | boolean; not?: string | boolean; matches?: string }

export interface StreamDef {
  /** Đường tới mảng các mục trong một dòng (claude). Thiếu thì cả dòng là một mục (agy). */
  each?: string[];
  /** Mọi đường dẫn trong call, result và tools tính từ mục. */
  call: { where: Match[]; id: string[]; name: string[] };
  result: { where: Match[]; id: string[]; pass: Match[]; fail: Match[] };
  tools: Record<string, { kind: 'read' | 'edit' | 'command'; target: string[] }>;
  /** Hai mục này tính từ cả dòng. */
  model?: { where: Match[]; path: string[] };
  final?: { where: Match[]; path: string[] };
}

export type StreamSignal =
  | { type: 'model'; model: string }
  | { type: 'call'; id: string; kind: 'read' | 'edit' | 'command'; target: string | null }
  | { type: 'result'; id: string; outcome: TestOutcome }
  | { type: 'final'; text: string };

/** Ném lỗi có tên trường nếu khai báo sai. */
export function compileStream(where: string, def: StreamDef): (line: string) => StreamSignal[];
```

- `ModeDef` thành `{ args: string[]; stream?: StreamDef }`. `Adapter` thêm `readLine: ((line: string) => StreamSignal[]) | null`.

- [ ] **Step 1: Viết test**

Trong `tests/adapters/stream.test.ts`, khai báo hai hằng `CLAUDE` và `AGY` kiểu `StreamDef` với đúng giá trị ở Task 6 (Task 6 sẽ thay chúng bằng bản đọc từ file dựng sẵn), và các dòng mẫu sau. Dòng của `agy` chép từ lần chạy thật ngày 2027-01-01, đã rút gọn.

```ts
const agyStep = (i: number, state: string, name: string, info: object) => JSON.stringify({ event: 'step_update',
  step_update: { conversation_id: 'c', step_index: i, state, step_type: 'tool', tool_name: name, tool_info: { name, ...info } } });
const claudeCall = (id: string, name: string, input: object) => JSON.stringify({ type: 'assistant',
  message: { model: 'claude-sonnet-5-6', content: [{ type: 'text', text: 'ok' }, { type: 'tool_use', id, name, input }] } });
const claudeResult = (id: string, content: unknown, is_error?: boolean) => JSON.stringify({ type: 'user',
  message: { content: [{ type: 'tool_result', tool_use_id: id, content, is_error }] } });

it('agy: model, call, pass, fail and a denied command', () => {
  const read = compileStream('agy', AGY);
  const init = (more: object) => JSON.stringify({ event: 'init', conversation_id: 'c', init: { ...more, cwd: '/wt', tools: [] } });
  expect(read(init({ model: 'gemini-4-hydrogen-low' }))).toEqual([{ type: 'model', model: 'gemini-4-hydrogen-low' }]);
  expect(read(init({}))).toEqual([]); // gọi không kèm --model
  expect(read(agyStep(6, 'ACTIVE', 'read_file', { parameters: { Path: '/wt/a.txt' } })))
    .toEqual([{ type: 'call', id: '6', kind: 'read', target: '/wt/a.txt' }]);
  const done = (output: string) => read(agyStep(10, 'DONE', 'run_command', { parameters: { CommandLine: 'npm test' }, output }));
  expect(done('Command exited with code 0.\n\nCommand output:\nok')).toEqual([{ type: 'result', id: '10', outcome: 'pass' }]);
  expect(done('Command exited with code 1.\n')).toEqual([{ type: 'result', id: '10', outcome: 'fail' }]);
  expect(read(agyStep(8, 'DONE', 'run_command', { parameters: { CommandLine: 'npm test' } }))) // agy có lúc không kèm output
    .toEqual([{ type: 'result', id: '8', outcome: 'unknown' }]);
  expect(read(agyStep(12, 'ERROR', 'run_command', { error: { type: 'TOOL_ERROR', message: 'user denied permission' } })))
    .toEqual([{ type: 'result', id: '12', outcome: 'unknown' }]);
});

it('claude: model, call, pass, fail and a denied command', () => {
  const read = compileStream('claude', CLAUDE);
  expect(read(claudeCall('t1', 'Bash', { command: 'npm test', description: 'x' }))).toEqual([
    { type: 'model', model: 'claude-sonnet-5-6' }, { type: 'call', id: 't1', kind: 'command', target: 'npm test' }]);
  const outcome = (...a: Parameters<typeof claudeResult>) => read(claudeResult(...a)).map((s) => (s as { outcome: string }).outcome);
  expect(outcome('t1', 'ok', false)).toEqual(['pass']);
  expect(outcome('t1', 'ok')).toEqual(['pass']);
  expect(outcome('t1', 'Exit code 1\nFAIL', true)).toEqual(['fail']);
  expect(outcome('t1', [{ type: 'text', text: 'Exit code 2' }], true)).toEqual(['fail']);
  expect(outcome('t1', 'Permission to use Bash has been denied', true)).toEqual(['unknown']);
});

it('ignores the synthetic model and keeps the final text', () => {
  // assistant có message.model '<synthetic>' và content [{type:'text'}] → []
  // {"type":"result","is_error":true,"result":"Failed to authenticate"} → [{ type: 'final', text: 'Failed to authenticate' }]
});

it('ignores lines it does not understand', () => {
  for (const line of ['', 'rác', '{"type":', '[]', 'null', '42', '{"type":"assistant"}', '{"type":"user","message":{"content":"chữ"}}'])
    expect(compileStream('claude', CLAUDE)(line)).toEqual([]);
  expect(compileStream('claude', CLAUDE)(claudeCall('t2', 'TodoWrite', {}))).toEqual([{ type: 'model', model: 'claude-sonnet-5-6' }]);
});

it('a call without its target still counts', () => {
  expect(compileStream('claude', CLAUDE)(claudeCall('t3', 'Grep', { pattern: 'x' }))[1]).toEqual({ type: 'call', id: 't3', kind: 'read', target: null });
});
```

```ts
// tests/adapters/definition.test.ts, describe('compileTool stream')
it('has no readLine without stream', …)          // compileTool('t', base).readLine toBeNull()
it('exposes readLine for the work mode', …)      // typeof compileTool('t', với modes.work.stream = AGY).readLine === 'function'
it('rejects a stream it cannot use, naming the field', () => {
  // thiếu call          → /modes\.work\.stream\.call/
  // tools.X.kind = 'x'  → /modes\.work\.stream\.tools\.X\.kind/
  // matches: '('        → /modes\.work\.stream\.result\.fail/
  // Match có hai phép so → /equals, not, matches/
  // modes.review.stream → /modes\.review/
});
it('includes stream in the hash', …)             // hai định nghĩa chỉ khác stream → hash khác nhau
```

- [ ] **Step 2: Chạy test, phải hỏng**

Run: `npx vitest run tests/adapters`
Expected: FAIL, không tìm thấy `src/adapters/stream.js`.

- [ ] **Step 3: Viết `src/adapters/stream.ts` và nối vào `compileTool`**

- Thứ tự tín hiệu trong một dòng: `model`, rồi `call`/`result` theo thứ tự các mục, rồi `final`.
- Giá trị dùng để so `matches` và để lấy `final`: chuỗi thì giữ nguyên; mảng thì nối các trường `text`; còn lại là `null` và không khớp.
- `not` khớp cả khi trường không có. `id` là số thì đổi sang chuỗi; thiếu `id` thì bỏ mục đó.
- `result`: mọi `Match` trong `pass` khớp → `pass`; không thì mọi `Match` trong `fail` khớp → `fail`; còn lại → `unknown`. `pass` hoặc `fail` rỗng thì không bao giờ khớp.
- Model rỗng hoặc bắt đầu bằng `<` thì bỏ qua. Công cụ không có trong `tools` thì không sinh tín hiệu `call`.
- Chỉ `modes.work` được có `stream`.

- [ ] **Step 4: Chạy test và kiểm tra kiểu, phải đạt**

Run: `npx vitest run tests/adapters && npx tsc --noEmit`
Expected: đạt hết.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat(adapters): read tool streams from the definition file"
```

---

### Task 5: Sự kiện `worker_activity`

**Files:**
- Create: `src/activity.ts`, `tests/activity.test.ts`
- Modify: `src/worker.ts`, `src/orchestrator.ts`
- Test: `tests/worker.test.ts`, `tests/orchestrator.test.ts`, `tests/helpers/fakeTool.ts`, `tests/fixtures/fake-tool.mjs`

**Interfaces:**
- Consumes: `StreamSignal`, `StreamDef`, `Adapter.readLine` (Task 4); `EventDetails`, `emit` (Task 1); `WorkerEvent` (Task 2).
- Produces, trong `src/activity.ts`:

```ts
export type Activity = EventDetails['worker_activity'];
export class ActivityLog {
  constructor(opts: { worktree: string; testCommand: string; emit: (a: Activity, summary: string) => void; now?: () => number });
  accept(signal: StreamSignal): void; // chỉ dùng 'call' và 'result', bỏ qua loại khác
  flush(): void;                      // ghi nốt phần đang gộp
}
```

- `WorkerEvent` thêm `{ type: 'activity'; activity: Activity; summary: string; model: string | null }`.
- `runInvocation(inv, cwd, timeoutMs, onLine?: (line: string) => void)`.

- [ ] **Step 1: Viết test cho `ActivityLog`**

Hàm dựng trong test: `worktree: '/wt'`, `testCommand: 'npm test'`, `now` là biến test tự tăng, `emit` đẩy `[activity, summary]` vào mảng `out`.

```ts
it('merges calls of one kind within two seconds', () => {
  // read a.ts lúc 0, b.ts lúc 500, c.ts lúc 900, d.ts lúc 2100, rồi edit d.ts lúc 2200
  expect(out).toEqual([
    [{ kind: 'read', target: 'a.ts' }, 'đọc a.ts'],
    [{ kind: 'read', target: 'd.ts', count: 3 }, 'đọc 3 file'],
    [{ kind: 'edit', target: 'd.ts' }, 'sửa d.ts']]);
});
it('writes what is pending before another kind, and on flush', () => {
  // read a lúc 0, b lúc 100, edit c lúc 200, edit d lúc 300, flush()
  expect(out.map(([a]) => a)).toEqual([{ kind: 'read', target: 'a' }, { kind: 'read', target: 'b' }, { kind: 'edit', target: 'c' }, { kind: 'edit', target: 'd' }]);
});
it('logs the start and the result of each test run at once', () => {
  // command 'npm test -- login' id 1 lúc 0, result 1 fail lúc 100, command 'npm test' id 2 lúc 200, result 2 pass lúc 300
  expect(out).toEqual([
    [{ kind: 'test', target: 'npm test -- login' }, 'chạy test'],
    [{ kind: 'test', target: 'npm test -- login', outcome: 'fail' }, 'test hỏng'],
    [{ kind: 'test', target: 'npm test' }, 'chạy test'],
    [{ kind: 'test', target: 'npm test', outcome: 'pass' }, 'test qua']]);
});
it.each(['npm test | tail -5', 'npm test; echo xong', 'npm test || true', 'npm test &'])('does not trust the exit code of %s', (cmd) => {
  // command cmd id 1, result 1 pass → outcome 'unknown', summary 'test: không rõ kết quả'
});
it.each(['npm test 2>&1', 'npm test && echo ok'])('trusts the exit code of %s', (cmd) => { /* result pass → outcome 'pass' */ });
it.each(['npm testing', 'npx vitest run', 'cd x && npm test'])('%s is an ordinary command', (cmd) => { /* kind 'command' */ });
it('shortens targets and never logs more than the first line of a command', () => {
  // read '/wt/src/a.ts' → 'src/a.ts'; read '/etc/hosts' → '/etc/hosts'; read null → target null, summary 'đọc file'
  // command "cat > a.ts <<'EOF'\nconst secret = 1;\nEOF" → "cat > a.ts <<'EOF' …"
  // command 'x'.repeat(500) → đúng 200 ký tự, ký tự cuối là '…'
});
```

- [ ] **Step 2: Viết test cho worker và orchestrator**

`fakeDefinition` nhận thêm `stream?: StreamDef` (đặt vào `modes.work`). `fake-tool.mjs` đọc thêm biến `FAKE_STREAM_FILE`: in nguyên nội dung file đó ra stdout **trước** khi làm việc của mode.

```ts
// tests/worker.test.ts
it('reports activity while the worker runs, with the real model', async () => {
  // FAKE_STREAM_FILE chứa: claudeCall('1','Read',{file_path:'a.ts'}), 'rác', claudeCall('2','Edit',{file_path:'a.ts'})
  expect(seen.filter((e) => e.type === 'activity')).toEqual([
    { type: 'activity', activity: { kind: 'read', target: 'a.ts' }, summary: 'đọc a.ts', model: 'claude-sonnet-5-6' },
    { type: 'activity', activity: { kind: 'edit', target: 'a.ts' }, summary: 'sửa a.ts', model: 'claude-sonnet-5-6' }]);
  expect(r.outcome).toBe('changed');
  expect(r.model).toBe('claude-sonnet-5-6');
});
it('survives an activity callback that throws', async () => { /* onEvent ném lỗi khi type là 'activity' → outcome vẫn 'changed' */ });
it('explains an exit without stderr by the final text', async () => {
  // mode 'autherror' (Task 3) với stream CLAUDE → outcome 'error', block.detail chứa 'OAuth session expired'
});

// describe('runInvocation')
it('splits lines without breaking Vietnamese text', async () => {
  // node -e ghi Buffer của 'Xin chào\nviệc cuối' thành hai lần, cắt giữa byte của 'à', cách nhau 50 ms
  expect(lines).toEqual(['Xin chào', 'việc cuối']);
  expect(r.stdout).toBe('Xin chào\nviệc cuối');
});
```

```ts
// tests/orchestrator.test.ts, trong describe('event details')
it('logs worker activity between the start and the end of the worker', async () => {
  // công cụ 'fake' có stream CLAUDE và FAKE_STREAM_FILE một dòng Read
  const e = readEvents(root, 'demo').find((x) => x.type === 'worker_activity')!;
  expect(e).toMatchObject({ taskId: 1, role: 'worker', tool: 'fake', model: 'claude-sonnet-5-6', detail: { kind: 'read' } });
  // vị trí của nó nằm sau worker_started và trước tests_started
});
```

- [ ] **Step 3: Chạy test, phải hỏng**

Run: `npx vitest run tests/activity.test.ts tests/worker.test.ts tests/orchestrator.test.ts -t "activity|calls of|pending|exit code|ordinary|shortens|final text|Vietnamese"`
Expected: FAIL.

- [ ] **Step 4: Viết `src/activity.ts`**

- Lệnh là `test` khi dòng đầu của nó, sau khi gộp khoảng trắng, bằng `testCommand` hoặc bắt đầu bằng `testCommand` + dấu cách.
- Kết quả test chỉ được tin khi **cả lệnh gốc** không khớp `/[|;\n]|&\s*$/`; ngược lại là `unknown`. Nhớ lệnh theo `id` để ghép kết quả; `result` của lệnh không phải test thì bỏ qua.
- Đường dẫn nằm trong `worktree`, hoặc trong `realpath` của nó (macOS đổi `/var` thành `/private/var`), thì ghi dạng tương đối.
- Cùng `kind` trong vòng 2000 ms kể từ lần ghi trước thì gộp: `target` là lần cuối, `count` là số lần gộp và chỉ có khi lớn hơn 1.
- `summary` khi gộp: `đọc N file`, `sửa N lần`, `chạy N lệnh`; một lần: `đọc <target>`, `sửa <target>`, `chạy <target>`; không có `target`: `đọc file`, `sửa file`, `chạy lệnh`.

- [ ] **Step 5: Nối vào `runInvocation`, `runWorker` và `runTask`**

- `runInvocation`: đặt `setEncoding('utf8')` cho hai luồng. `onLine` được gọi cho từng dòng, kể cả dòng cuối không có ký tự xuống dòng; lỗi do `onLine` ném ra thì bỏ qua.
- `runWorker`: chỉ truyền `onLine` khi `adapter.readLine` khác `null`. Model là tín hiệu `model` mới nhất, không có thì `adapter.actualModel(run.stdout)` như cũ. Gọi `flush()` ngay khi tiến trình worker kết thúc, trước mọi kiểm tra khác.
- `outcome: 'error'`: lý do là stderr; stderr rỗng thì là văn bản của tín hiệu `final`. Giữ dạng `Mã thoát <code>: <lý do>` và giới hạn 500 ký tự.
- `runTask`: `worker_activity` có `role: 'worker'`, `tool`, `modelRequested`, `model` như `worker_finished`.

- [ ] **Step 6: Chạy test và kiểm tra kiểu, phải đạt**

Run: `npx vitest run && npx tsc --noEmit`
Expected: mọi test đạt, `tsc` không báo lỗi.

- [ ] **Step 7: Commit**

```bash
git add src tests
git commit -m "feat(events): log what each worker is doing"
```

---

### Task 6: Bật luồng cho `claude` và `agy`, tài liệu

**Files:**
- Modify: `src/adapters/builtin/claude.json`, `src/adapters/builtin/agy.json`, `README.md`, `CLAUDE.md`, `skills/capo-plan/SKILL.md`
- Test: `tests/adapters/claude.test.ts`, `tests/adapters/agy.test.ts`, `tests/adapters/stream.test.ts`, `tests/adapters/load.test.ts`

**Interfaces:**
- Consumes: `StreamDef` (Task 4), `ActivityLog` (Task 5).
- Produces: không có gì cho task sau.

- [ ] **Step 1: Viết test**

- `claude.test.ts`: chế độ `work` có `--output-format stream-json` và `--verbose`; chế độ `review` vẫn có `--output-format json` và không có `--verbose`; `readLine` khác `null`.
- `agy.test.ts`: dòng kiểm tra `--output-format` đổi từ `json` sang `stream-json`; `readLine` khác `null`.
- `stream.test.ts`: bỏ hai hằng `CLAUDE` và `AGY`, lấy `modes.work.stream` từ hai file JSON dựng sẵn; các test cũ giữ nguyên.
- `load.test.ts`: công cụ `{"extends":"claude","env":{"X":"1"}}` vẫn là `trusted` và có `readLine`.

- [ ] **Step 2: Chạy test, phải hỏng**

Run: `npx vitest run tests/adapters`
Expected: FAIL.

- [ ] **Step 3: Sửa hai file dựng sẵn**

`claude.json`: trong `modes.work.args`, `"json"` thành `"stream-json","--verbose"`. Thêm `modes.work.stream`:

```json
{"each":["message","content"],
 "call":{"where":[{"path":["type"],"equals":"tool_use"}],"id":["id"],"name":["name"]},
 "result":{"where":[{"path":["type"],"equals":"tool_result"}],"id":["tool_use_id"],
   "pass":[{"path":["is_error"],"not":true}],
   "fail":[{"path":["is_error"],"equals":true},{"path":["content"],"matches":"^Exit code [1-9]"}]},
 "tools":{"Read":{"kind":"read","target":["input","file_path"]},"Glob":{"kind":"read","target":["input","path"]},
   "Grep":{"kind":"read","target":["input","path"]},"Edit":{"kind":"edit","target":["input","file_path"]},
   "Write":{"kind":"edit","target":["input","file_path"]},"Bash":{"kind":"command","target":["input","command"]}},
 "model":{"where":[{"path":["type"],"equals":"assistant"}],"path":["message","model"]},
 "final":{"where":[{"path":["type"],"equals":"result"}],"path":["result"]}}
```

`agy.json`: trong `modes.work.args`, `"json"` thành `"stream-json"`. Thêm `modes.work.stream`:

```json
{"call":{"where":[{"path":["step_update","step_type"],"equals":"tool"},{"path":["step_update","state"],"equals":"ACTIVE"}],
   "id":["step_update","step_index"],"name":["step_update","tool_name"]},
 "result":{"where":[{"path":["step_update","step_type"],"equals":"tool"},{"path":["step_update","state"],"not":"ACTIVE"}],
   "id":["step_update","step_index"],
   "pass":[{"path":["step_update","tool_info","output"],"matches":"^Command exited with code 0\\."}],
   "fail":[{"path":["step_update","tool_info","output"],"matches":"^Command exited with code -?[1-9]"}]},
 "tools":{
   "read_file":{"kind":"read","target":["step_update","tool_info","parameters","Path"]},
   "list_dir":{"kind":"read","target":["step_update","tool_info","parameters","Path"]},
   "grep_search":{"kind":"read","target":["step_update","tool_info","parameters","Path"]},
   "find_by_name":{"kind":"read","target":["step_update","tool_info","parameters","Path"]},
   "edit_file":{"kind":"edit","target":["step_update","tool_info","parameters","Path"]},
   "write_file":{"kind":"edit","target":["step_update","tool_info","parameters","Path"]},
   "multi_replace_file_content":{"kind":"edit","target":["step_update","tool_info","parameters","Path"]},
   "sed_file":{"kind":"edit","target":["step_update","tool_info","parameters","Path"]},
   "run_command":{"kind":"command","target":["step_update","tool_info","parameters","CommandLine"]}},
 "model":{"where":[{"path":["event"],"equals":"init"}],"path":["init","model"]},
 "final":{"where":[{"path":["event"],"equals":"result"}],"path":["result","response"]}}
```

Đã thấy trên máy thật: `read_file`, `edit_file`, `write_file`, `run_command`. Năm tên còn lại lấy từ danh sách công cụ mà `agy` công bố, chưa thấy chạy; nếu trường đường dẫn của chúng không phải `Path` thì `target` là `null`, không sai.

- [ ] **Step 4: Chạy test, phải đạt**

Run: `npx vitest run && npx tsc --noEmit`
Expected: mọi test đạt, `tsc` không báo lỗi.

- [ ] **Step 5: Chạy thử với công cụ thật**

Trong một thư mục tạm có `git init`, `a.txt` và `package.json` với `"test": "echo ok"`, viết một script tạm (không commit) nạp bản build: lấy adapter từ `loadAdapters`, gọi `build` với lời nhắc "đọc a.txt, thêm một dòng vào a.txt, chạy npm test", `allowCommands: ['npm test']`, chạy bằng `runInvocation` với `onLine` đưa tín hiệu vào `ActivityLog`, rồi in các hoạt động.

Run: script trên, một lần với `agy` (model `gemini-4-hydrogen-low`), một lần với `claude` (model `haiku`)
Expected: cả hai in lần lượt `read a.txt`, `edit a.txt`, `test npm test`, `test npm test pass`; `claude` có model thật, `agy` có `gemini-4-hydrogen-low`. Riêng `agy` có lúc không kèm output của lệnh (đã thấy khi nó gọi nhiều công cụ cùng lúc); khi đó dòng cuối là `test npm test unknown`, vẫn tính là đạt. Chạy lại một lần để thấy `pass`.

`claude` cần người dùng đã đăng nhập trong terminal. Nếu output là `OAuth session expired`, **dừng bước này và báo người dùng đăng nhập**; không tự đăng nhập, không bỏ qua bước.

- [ ] **Step 6: Cập nhật tài liệu**

- `README.md`:
  - mục "Thêm công cụ": mô tả `modes.work.stream` bằng bảng các trường của `StreamDef`, kèm ví dụ của `agy`; nói rõ công cụ không có mục này vẫn chạy bình thường nhưng màn theo dõi chỉ thấy "đang làm";
  - mục "Ghi chú tương thích": `agy` 1.6.7 và `claude` 2.1.330, output `stream-json`; `agy` chỉ báo model khi plan ghi `agy / <model>`. Sửa dòng cũ nói `model` của `agy` luôn là `null`;
  - mục "Lưu ý khi chạy": sau khi nâng cấp bản này phải chạy lại `capo tool check agy` và mọi công cụ loại `verify`; `claude` và tài khoản `extends` nó mà chỉ đổi `env`/`maxParallel` thì không cần; bản sao `claude` chép tay `modes` sẽ mất `trusted`;
  - mục mới "Nhật ký": nơi đặt `events.jsonl`, và dữ liệu nào được ghi, dữ liệu nào không (không nội dung file, prompt, output).
- `skills/capo-plan/SKILL.md`: ở bước 1, thêm một câu: việc giao cho `agy` luôn ghi rõ model (`agy / <model>`, tên lấy từ `agy models`), vì thiếu thì không biết model nào đã làm.
- `CLAUDE.md`: thêm `activity` vào danh sách `src/`; trạng thái của plan này thành `Implemented`; dòng của spec ghi phần sự kiện (mục 7) đã làm, màn theo dõi chưa.

- [ ] **Step 7: Commit**

```bash
git add src tests README.md CLAUDE.md skills
git commit -m "feat(adapters): stream claude and agy activity"
```

---

## Sửa sau khi review cả nhánh (2027-01-01)

Các điểm dưới đây thay cho phần tương ứng ở trên. Plan của màn theo dõi dùng theo đây.

- **Task 4, test chạy nền:** `StreamDef.result` có thêm `unfinished?: Match[]`, đường dẫn tính từ cả dòng. Đúng thì kết quả là `unknown`. `claude` đưa một lệnh xuống chạy nền thì trả về `is_error: false` ngay, kèm `tool_use_result.backgroundTaskId`; trước khi sửa, test kiểu này bị ghi là qua.
- **Task 5, nối lệnh:** chỉ xét phần đứng sau `testCommand`. Có `|`, `;`, xuống dòng hoặc `&` đứng riêng (không phải `2>&1`, `&>`, `&&`) thì kết quả là `unknown`. Có `&&` thì chỉ tin `pass`.
- **Task 5, gộp sự kiện:** phần đang giữ lại được ghi khi hết 2 giây, không đợi lần gọi sau. `ActivityLog` không còn tham số `now`; test dùng đồng hồ giả của vitest.
- **Task 3 và 5, lý do lỗi:** `exitReason` trong `src/worker.ts` dùng chung cho worker, review và `capo tool check`: câu trả lời cuối kèm stderr, không có thì dòng chữ cuối công cụ in ra, tối đa 500 ký tự. Không đưa dòng JSON vào vì nó có thể chứa nội dung file.
