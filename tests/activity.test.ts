import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdirSync, mkdtempSync, realpathSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ActivityLog, type Activity } from '../src/activity.js';

let out: [Activity, string][];
const open = (worktree = '/wt', testCommand = 'npm test') =>
  new ActivityLog({ worktree, testCommand, emit: (a, summary) => out.push([a, summary]) });
const call = (log: ActivityLog, kind: 'read' | 'edit' | 'command', target: string | null, at = Date.now(), id = 'x') => {
  vi.advanceTimersByTime(at - Date.now());
  log.accept({ type: 'call', id, kind, target });
};
const targets = () => out.map(([a]) => a.target);

beforeEach(() => { out = []; vi.useFakeTimers({ now: 0 }); });
afterEach(() => { vi.useRealTimers(); });

describe('ActivityLog', () => {
  it('merges calls of one kind within two seconds', () => {
    const log = open();
    call(log, 'read', 'a.ts', 0); call(log, 'read', 'b.ts', 500); call(log, 'read', 'c.ts', 900); call(log, 'read', 'd.ts', 1900);
    call(log, 'edit', 'd.ts', 2100);
    expect(out).toEqual([
      [{ kind: 'read', target: 'a.ts' }, 'đọc a.ts'],
      [{ kind: 'read', target: 'd.ts', count: 3 }, 'đọc 3 file'],
      [{ kind: 'edit', target: 'd.ts' }, 'sửa d.ts']]);
  });

  it('writes a held call once the two seconds are over, even when no other call follows', () => {
    const log = open();
    call(log, 'command', 'ls', 0); call(log, 'command', 'npm run build', 300);
    vi.advanceTimersByTime(1699);
    expect(targets()).toEqual(['ls']);
    vi.advanceTimersByTime(1);
    expect(targets()).toEqual(['ls', 'npm run build']);
    call(log, 'command', 'pwd', 2100); // the two seconds start again at that write
    expect(targets()).toHaveLength(2);
    log.flush();
    vi.advanceTimersByTime(60_000);
    expect(targets()).toEqual(['ls', 'npm run build', 'pwd']);
  });

  it('writes what is pending before another kind, and on flush', () => {
    const log = open();
    call(log, 'read', 'a', 0); call(log, 'read', 'b', 100); call(log, 'edit', 'c', 200); call(log, 'edit', 'd', 300);
    log.flush();
    log.flush();
    expect(out.map(([a]) => a)).toEqual([{ kind: 'read', target: 'a' }, { kind: 'read', target: 'b' }, { kind: 'edit', target: 'c' }, { kind: 'edit', target: 'd' }]);
  });

  it('counts merged edits and commands in the summary', () => {
    const log = open();
    for (const kind of ['edit', 'command'] as const) for (let i = 0; i < 3; i++) call(log, kind, `${kind}${i}`);
    log.flush();
    expect(out.map(([, s]) => s)).toEqual(['sửa edit0', 'sửa 2 lần', 'chạy command0', 'chạy 2 lệnh']);
  });

  it('logs the start and the result of each test run at once', () => {
    const log = open();
    call(log, 'command', 'npm test -- login', 0, '1');
    log.accept({ type: 'result', id: '1', outcome: 'fail' });
    call(log, 'command', 'npm test', 200, '2');
    log.accept({ type: 'result', id: '2', outcome: 'pass' });
    log.accept({ type: 'result', id: '2', outcome: 'pass' }); // reported twice: only the first one counts
    expect(out).toEqual([
      [{ kind: 'test', target: 'npm test -- login' }, 'chạy test'],
      [{ kind: 'test', target: 'npm test -- login', outcome: 'fail' }, 'test hỏng'],
      [{ kind: 'test', target: 'npm test' }, 'chạy test'],
      [{ kind: 'test', target: 'npm test', outcome: 'pass' }, 'test qua']]);
  });

  const outcomeOf = (command: string, testCommand = 'npm test', outcome: 'pass' | 'fail' = 'pass') => {
    const log = open('/wt', testCommand);
    call(log, 'command', command, 0, '1');
    log.accept({ type: 'result', id: '1', outcome });
    return out;
  };
  it.each(['npm test | tail -5', 'npm test; echo xong', 'npm test || true', 'npm test &', 'npm test & echo xong', 'npm test & wait', 'npm test\necho xong'])(
    'does not trust the exit code of %j', (cmd) => {
      const [[start], [result, summary]] = outcomeOf(cmd);
      expect(start.kind).toBe('test');
      expect(result).toMatchObject({ kind: 'test', outcome: 'unknown' });
      expect(summary).toBe('test: không rõ kết quả');
    });
  it.each(['npm test 2>&1', 'npm test &> a.log', 'npm test >& a.log', 'npm test>a.log', 'npm test && echo ok', 'npm   test'])('trusts the exit code of %j', (cmd) => {
    expect(outcomeOf(cmd)[1][0]).toMatchObject({ kind: 'test', outcome: 'pass' });
  });
  it('does not blame the tests for a command that failed after them', () => {
    expect(outcomeOf('npm test && npm run lint', 'npm test', 'fail')[1][0]).toMatchObject({ kind: 'test', outcome: 'unknown' });
    out = [];
    expect(outcomeOf('npm test 2>&1', 'npm test', 'fail')[1][0]).toMatchObject({ kind: 'test', outcome: 'fail' });
  });
  it('trusts a test command that itself has several parts', () => {
    expect(outcomeOf('cd web; npm test -- a', 'cd web; npm test')[1][0]).toMatchObject({ kind: 'test', outcome: 'pass' });
  });
  it.each(['npm testing', 'npx vitest run', 'cd x && npm test'])('%j is an ordinary command', (cmd) => {
    expect(outcomeOf(cmd)).toEqual([[{ kind: 'command', target: cmd }, `chạy ${cmd}`]]);
  });

  it('shortens targets and never logs more than the first line of a command', () => {
    const log = open();
    call(log, 'read', '/wt/src/a.ts', 0); call(log, 'read', '/etc/hosts', 3000); call(log, 'read', null, 6000);
    call(log, 'read', '/wt', 9000); call(log, 'read', '/wt2/a.ts', 12000);
    expect(targets()).toEqual(['src/a.ts', '/etc/hosts', null, '.', '/wt2/a.ts']);
    expect(out[2][1]).toBe('đọc file');
    out = [];
    call(log, 'command', "cat > a.ts <<'EOF'\nconst secret = 1;\nEOF", 15000);
    call(log, 'command', 'x'.repeat(500), 18000);
    expect(JSON.stringify(out)).not.toContain('secret');
    expect(targets()[0]).toBe("cat > a.ts <<'EOF' …");
    expect(targets()[1]).toBe(`${'x'.repeat(199)}…`);
  });

  it('knows the worktree by its real path too', () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'capo-act-')));
    mkdirSync(join(root, 'real'));
    symlinkSync(join(root, 'real'), join(root, 'link'));
    call(open(join(root, 'link')), 'edit', join(root, 'real', 'src', 'a.ts'));
    expect(targets()).toEqual(['src/a.ts']);
  });
});
