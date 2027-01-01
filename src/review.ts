import type { Adapter } from './adapters/types.js';
import type { Policy } from './config.js';
import { git } from './git.js';
import type { Plan, PlanTask } from './plan/parse.js';
import { runInvocation } from './worker.js';

export class ReviewError extends Error {
  constructor(public kind: 'timeout' | 'tool_unavailable', message: string) {
    super(message);
  }
}

export interface Verdict {
  verdict: 'pass' | 'fail';
  /** What the worker gets when it has to try again. */
  notes: string;
  /** A short title for each thing to fix; empty when the reviewer gave no usable list. */
  items: string[];
  planChange: string | null;
}

const BAD_FORMAT: Verdict = { verdict: 'fail', notes: 'Review trả về sai định dạng', items: [], planChange: null };

export function buildReviewPrompt(plan: Plan, task: PlanTask, specPath: string, diff: string, testOutput: string): string {
  return [
    `Bạn là người review. Hãy review việc ${task.id}: ${task.name} của plan ${plan.path}.`,
    `Spec: ${specPath}`,
    '',
    '## Nội dung việc',
    task.body,
    '',
    '## Thay đổi (git diff)',
    diff,
    '',
    '## Kết quả chạy test',
    testOutput,
    '',
    '## Tiêu chí',
    '- Đúng việc trong plan; đúng spec; test qua; không làm thừa ngoài việc.',
    '',
    '"items": mỗi điều cần sửa là một tiêu đề dưới 60 ký tự; đạt thì để [].',
    'Trả lời CHỈ một khối JSON, không thêm chữ nào khác:',
    '{"verdict":"pass"|"fail","notes":"<nhận xét cụ thể, nếu fail thì nói cần sửa gì>","items":["<tiêu đề ngắn của từng điều cần sửa>"],"planChange":null|"<đề xuất đổi plan nếu việc này không thể làm đúng như plan>"}',
  ].join('\n');
}

function extractJsonObject(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const candidates = [text.trim(), fenced?.[1]?.trim() ?? '', text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)];
  for (const c of candidates) {
    if (!c) continue;
    try {
      return JSON.parse(c);
    } catch {
      // try next candidate
    }
  }
  return null;
}

/** The reviewer's answer, or null when stdout is not the JSON that the tool prints. */
function answerOf(stdout: string): string | null {
  try {
    const { result } = JSON.parse(stdout) as { result?: unknown };
    return typeof result === 'string' ? result : null;
  } catch {
    return null;
  }
}

function readItems(raw: unknown): string[] {
  if (!Array.isArray(raw) || raw.some((x) => typeof x !== 'string')) return [];
  return (raw as string[]).map((x) => x.trim().slice(0, 120)).filter((x) => x !== '');
}

export function parseVerdict(stdout: string): Verdict {
  const text = answerOf(stdout);
  if (text === null) return BAD_FORMAT;
  const obj = extractJsonObject(text) as { verdict?: unknown; notes?: unknown; items?: unknown; planChange?: unknown } | null;
  if (!obj || (obj.verdict !== 'pass' && obj.verdict !== 'fail')) return BAD_FORMAT;
  return {
    verdict: obj.verdict,
    notes: typeof obj.notes === 'string' ? obj.notes : '',
    items: readItems(obj.items),
    planChange: typeof obj.planChange === 'string' && obj.planChange !== '' ? obj.planChange : null,
  };
}

export async function runReview(opts: {
  adapter: Adapter; worktree: string; plan: Plan; task: PlanTask; specPath: string;
  featBranch: string; testOutput: string; reviewModel: string; policy: Policy; timeoutMs: number;
}): Promise<{ verdict: Verdict; model: string | null }> {
  const diff = git(opts.worktree, ['diff', `${opts.featBranch}...HEAD`]);
  const prompt = buildReviewPrompt(opts.plan, opts.task, opts.specPath, diff, opts.testOutput);
  const inv = opts.adapter.build({
    mode: 'review', prompt, model: opts.reviewModel, policy: opts.policy, worktree: opts.worktree,
  });
  const run = await runInvocation(inv, opts.worktree, opts.timeoutMs);
  if (run.timedOut) throw new ReviewError('timeout', 'Review quá giờ');
  if (run.code === null) throw new ReviewError('tool_unavailable', `Không chạy được công cụ review: ${run.stderr.trim().slice(0, 300)}`);
  if (run.code !== 0) {
    // For example an expired login: nothing was reviewed, so this must not count as a failed review.
    const why = run.stderr.trim() || answerOf(run.stdout)?.trim() || `mã thoát ${run.code}`;
    throw new ReviewError('tool_unavailable', `Công cụ review lỗi: ${why.slice(0, 300)}`);
  }
  return { verdict: parseVerdict(run.stdout), model: opts.adapter.actualModel(run.stdout) };
}
