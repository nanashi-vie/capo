import { describe, it, expect } from 'vitest';
import { compileStream } from '../../src/adapters/stream.js';
import { AGY, CLAUDE, agyStep, claudeCall, claudeResult } from '../helpers/streams.js';

describe('compileStream', () => {
  it('agy: model, call, pass, fail and a denied command', () => {
    const read = compileStream('agy', AGY);
    const init = (more: object) => JSON.stringify({ event: 'init', conversation_id: 'c', init: { ...more, cwd: '/wt', tools: [] } });
    expect(read(init({ model: 'gemini-4-hydrogen-low' }))).toEqual([{ type: 'model', model: 'gemini-4-hydrogen-low' }]);
    expect(read(init({}))).toEqual([]); // called without --model
    expect(read(agyStep(6, 'ACTIVE', 'read_file', { parameters: { Path: '/wt/a.txt' } })))
      .toEqual([{ type: 'call', id: '6', kind: 'read', target: '/wt/a.txt' }]);
    const done = (output: string) => read(agyStep(10, 'DONE', 'run_command', { parameters: { CommandLine: 'npm test' }, output }));
    expect(done('Command exited with code 0.\n\nCommand output:\nok')).toEqual([{ type: 'result', id: '10', outcome: 'pass' }]);
    expect(done('Command exited with code 1.\n')).toEqual([{ type: 'result', id: '10', outcome: 'fail' }]);
    expect(read(agyStep(8, 'DONE', 'run_command', { parameters: { CommandLine: 'npm test' } }))) // agy sometimes leaves the output out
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

  it('claude: a command that went to the background has no result yet', () => {
    // Real lines of claude 2.1.358, shortened; both of these test runs failed later.
    const read = compileStream('claude', CLAUDE);
    const moved = claudeResult('t1', 'start\nCommand did not complete within its 2s timeout and was moved to the background (ID: b9ttl2bun).', false,
      { stdout: 'start', stderr: '', interrupted: false, backgroundTaskId: 'b9ttl2bun', timedOutAfterMs: 2000 });
    const asked = claudeResult('t2', 'Command running in background with ID: bzel83y2f.', false,
      { stdout: '', stderr: '', interrupted: false, backgroundTaskId: 'bzel83y2f' });
    const normal = claudeResult('t3', 'ok', false, { stdout: 'ok', stderr: '', interrupted: false });
    expect([moved, asked, normal].flatMap(read)).toEqual([
      { type: 'result', id: 't1', outcome: 'unknown' }, { type: 'result', id: 't2', outcome: 'unknown' }, { type: 'result', id: 't3', outcome: 'pass' }]);
  });

  it('ignores the synthetic model and keeps the final text', () => {
    const read = compileStream('claude', CLAUDE);
    expect(read(JSON.stringify({ type: 'assistant', message: { model: '<synthetic>', content: [{ type: 'text', text: 'x' }] } }))).toEqual([]);
    expect(read('{"type":"result","is_error":true,"result":"Failed to authenticate"}')).toEqual([{ type: 'final', text: 'Failed to authenticate' }]);
  });

  it('ignores lines it does not understand', () => {
    const read = compileStream('claude', CLAUDE);
    for (const line of ['', 'rác', '{"type":', '[]', 'null', '42', '{"type":"assistant"}', '{"type":"user","message":{"content":"chữ"}}',
      '{"type":"user","message":{"content":[null,1,"a"]}}']) expect(read(line)).toEqual([]);
    expect(read(claudeCall('t2', 'TodoWrite', {}))).toEqual([{ type: 'model', model: 'claude-sonnet-5-6' }]);
  });

  it('a call without its target still counts', () => {
    expect(compileStream('claude', CLAUDE)(claudeCall('t3', 'Grep', { pattern: 'x' }))[1]).toEqual({ type: 'call', id: 't3', kind: 'read', target: null });
  });

  it('a tool named like an object property is not one of ours', () => {
    expect(compileStream('claude', CLAUDE)(claudeCall('t4', 'constructor', {}))).toEqual([{ type: 'model', model: 'claude-sonnet-5-6' }]);
  });
});
