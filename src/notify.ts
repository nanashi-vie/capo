import { execFileSync } from 'node:child_process';
import { basename, resolve } from 'node:path';
import type { BlockKind } from './state/store.js';

const defaultRun = (cmd: string, args: string[]): void => {
  execFileSync(cmd, args, { stdio: 'ignore' });
};

const escapeAppleScript = (s: string): string => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

export function notifyUser(title: string, message: string, run: (cmd: string, args: string[]) => void = defaultRun): void {
  console.log(`[${title}] ${message}`);
  try {
    run('osascript', ['-e', `display notification "${escapeAppleScript(message)}" with title "${escapeAppleScript(title)}"`]);
  } catch {
    // notification is best effort; the stdout line above is the record
  }
}

/** Reads on after `Task 1 "…"`. */
const REASONS: Record<BlockKind, string> = {
  needs_permission: 'cần thêm quyền',
  needs_library: 'cần thêm thư viện',
  plan_change: 'cần đổi plan',
  review_limit: 'làm lại nhiều lần vẫn chưa qua review',
  merge_conflict: 'bị xung đột khi gộp',
  tests_failed_after_merge: 'hỏng test sau khi gộp thử',
  tool_unavailable: 'không dùng được công cụ',
  outside_write: 'có file ngoài worktree bị đổi',
  timeout: 'chạy quá giờ',
  no_changes: 'chạy xong mà không sửa gì',
  worker_error: 'bị lỗi khi chạy',
};

/** Several repos and plans can run at once, so every notification says which one it is about. */
export const runTitle = (repoRoot: string, slug: string): string => `Capo · ${basename(resolve(repoRoot))} / ${slug}`;

export const doneMessage = (tasks: number): string =>
  `Xong ${tasks > 1 ? 'cả ' : ''}${tasks} task, chờ bạn duyệt gộp vào dev`;

export function blockedMessage(blocked: { id: number; name: string; kind: BlockKind }[]): string {
  if (blocked.length === 0) return 'Có task không chạy được, xem bằng capo status';
  const list = blocked.map((t) => `Task ${t.id} "${t.name}" ${REASONS[t.kind]}`).join('; ');
  return blocked.length === 1 ? list : `${blocked.length} task cần bạn xử lý: ${list}`;
}
