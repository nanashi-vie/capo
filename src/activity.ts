import { realpathSync } from 'node:fs';
import { isAbsolute, relative } from 'node:path';
import type { StreamSignal } from './adapters/stream.js';
import type { ActivityKind, EventDetails, TestOutcome } from './state/events.js';

export type Activity = EventDetails['worker_activity'];

const MERGE_MS = 2000;
const MAX_TARGET = 200;

const clip = (text: string) => (text.length > MAX_TARGET ? `${text.slice(0, MAX_TARGET - 1)}…` : text);
const squeeze = (text: string) => text.trim().replace(/[ \t]+/g, ' ');

/** Only the first line: the rest of a command can be the content of a file (`cat > a.ts <<EOF`). */
function firstLine(command: string): string {
  const [first, ...rest] = squeeze(command).split('\n');
  return clip(rest.length > 0 ? `${first.trimEnd()} …` : first);
}

function summaryOf({ kind, target, count, outcome }: Activity): string {
  switch (kind) {
    case 'read': return count ? `đọc ${count} file` : `đọc ${target ?? 'file'}`;
    case 'edit': return count ? `sửa ${count} lần` : `sửa ${target ?? 'file'}`;
    case 'command': return count ? `chạy ${count} lệnh` : `chạy ${target ?? 'lệnh'}`;
    case 'test': return outcome === undefined ? 'chạy test'
      : { pass: 'test qua', fail: 'test hỏng', unknown: 'test: không rõ kết quả' }[outcome];
  }
}

/** Turns the tool calls of one worker into few, short log entries: never file contents, prompts or output. */
export class ActivityLog {
  private readonly roots: string[];
  private readonly testCommand: string;
  private readonly now: () => number;
  private readonly tests = new Map<string, { target: string; trusted: boolean }>();
  private last: { kind: ActivityKind; at: number } | null = null;
  private pending: { kind: ActivityKind; target: string | null; count: number } | null = null;

  constructor(private readonly opts: {
    worktree: string; testCommand: string; emit: (a: Activity, summary: string) => void; now?: () => number;
  }) {
    this.now = opts.now ?? Date.now;
    this.testCommand = squeeze(opts.testCommand);
    this.roots = [opts.worktree];
    try {
      this.roots.push(realpathSync(opts.worktree)); // macOS: tools report /private/var for /var
    } catch {
      // the path as given has to do
    }
  }

  accept(signal: StreamSignal): void {
    if (signal.type === 'result') return this.testResult(signal.id, signal.outcome);
    if (signal.type !== 'call') return;
    if (signal.kind !== 'command') return this.add(signal.kind, signal.target === null ? null : this.shortPath(signal.target));
    if (signal.target === null) return this.add('command', null);
    const target = firstLine(signal.target);
    const after = this.afterTestCommand(signal.target);
    if (after === null) return this.add('command', target);
    // Followed by another command, the exit code is no longer that of the tests.
    this.tests.set(signal.id, { target, trusted: !/[|;\n]|&\s*$/.test(after) });
    this.flush();
    this.write({ kind: 'test', target });
  }

  /** Write what is still being merged. */
  flush(): void {
    if (!this.pending) return;
    const { kind, target, count } = this.pending;
    this.pending = null;
    this.write({ kind, target, ...(count > 1 ? { count } : {}) });
  }

  private testResult(id: string, outcome: TestOutcome): void {
    const test = this.tests.get(id);
    if (!test) return;
    this.tests.delete(id);
    this.flush();
    this.write({ kind: 'test', target: test.target, outcome: test.trusted ? outcome : 'unknown' });
  }

  private add(kind: ActivityKind, target: string | null): void {
    if (this.pending && this.pending.kind !== kind) this.flush();
    this.pending = { kind, target, count: (this.pending?.count ?? 0) + 1 };
    if (this.last?.kind !== kind || this.now() - this.last.at >= MERGE_MS) this.flush();
  }

  private write(a: Activity): void {
    this.last = { kind: a.kind, at: this.now() };
    this.opts.emit(a, summaryOf(a));
  }

  /** What follows the test command in `command`, or null when it is another command. */
  private afterTestCommand(command: string): string | null {
    const text = squeeze(command);
    if (!text.startsWith(this.testCommand)) return null;
    const after = text.slice(this.testCommand.length);
    return /^(\s|[;|&]|$)/.test(after) ? after : null;
  }

  private shortPath(path: string): string {
    if (isAbsolute(path)) {
      for (const root of this.roots) {
        const rel = relative(root, path);
        if (rel === '') return '.';
        if (rel !== '..' && !rel.startsWith('../') && !isAbsolute(rel)) return clip(rel);
      }
    }
    return clip(path);
  }
}
