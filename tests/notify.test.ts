import { describe, it, expect, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { blockedMessage, doneMessage, notifyUser, runTitle } from '../src/notify.js';

describe('notifyUser', () => {
  it('calls osascript with the title and escapes quotes', () => {
    const calls: [string, string[]][] = [];
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    notifyUser('Tiêu đề', 'nói "xin chào"', (cmd, args) => { calls.push([cmd, args]); });
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toBe('osascript');
    const script = calls[0][1].join(' ');
    expect(script).toContain('Tiêu đề');
    expect(script).toContain('nói \\"xin chào\\"');
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
  it('reaches the stand-in from tests, never the desktop', () => {
    // Checked first, so that a broken setup fails here instead of showing a notification.
    expect(execFileSync('/bin/sh', ['-c', 'command -v osascript'], { encoding: 'utf8' })).toContain('tests/fixtures/bin/osascript');
    const calls = join(mkdtempSync(join(tmpdir(), 'capo-osa-')), 'calls.log');
    vi.stubEnv('FAKE_OSASCRIPT_LOG', calls);
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    notifyUser('Tiêu đề', 'nội dung');
    expect(readFileSync(calls, 'utf8')).toBe('display notification "nội dung" with title "Tiêu đề"\n');
    log.mockRestore();
    vi.unstubAllEnvs();
  });
  it('does not throw when the notifier fails', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(() => notifyUser('t', 'm', () => { throw new Error('no osascript'); })).not.toThrow();
    log.mockRestore();
  });
});

describe('notification texts', () => {
  const blocked = (id: number, kind: Parameters<typeof blockedMessage>[0][number]['kind']) => ({ id, name: `Việc ${id}`, kind });

  it('names the repo and the plan in the title', () => {
    expect(runTitle('/Users/me/shop', 'gui-email')).toBe('Capo · shop / gui-email');
  });
  it('says how many tasks are done', () => {
    expect(doneMessage(3)).toBe('Xong cả 3 task, chờ bạn duyệt gộp vào dev');
    expect(doneMessage(1)).toBe('Xong 1 task, chờ bạn duyệt gộp vào dev');
  });
  it('names the blocked task and the reason in words', () => {
    expect(blockedMessage([{ id: 1, name: 'Tạo bảng dữ liệu', kind: 'needs_library' }])).toBe('Task 1 "Tạo bảng dữ liệu" cần thêm thư viện');
  });
  it('puts the number of blocked tasks first, since long notifications are cut off', () => {
    expect(blockedMessage([blocked(1, 'timeout'), blocked(4, 'needs_permission')]))
      .toBe('2 task cần bạn xử lý: Task 1 "Việc 1" chạy quá giờ; Task 4 "Việc 4" cần thêm quyền');
  });
  it('still says something when no task is marked as blocked', () => {
    expect(blockedMessage([])).toBe('Có task không chạy được, xem bằng capo status');
  });
});
