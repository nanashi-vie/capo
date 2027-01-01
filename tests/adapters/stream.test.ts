import { describe, it, expect } from 'vitest';
import { compileStream, type StreamDef } from '../../src/adapters/stream.js';

const CLAUDE: StreamDef = {"each":["message","content"],
 "call":{"where":[{"path":["type"],"equals":"tool_use"}],"id":["id"],"name":["name"]},
 "result":{"where":[{"path":["type"],"equals":"tool_result"}],"id":["tool_use_id"],
   "pass":[{"path":["is_error"],"not":true}],
   "fail":[{"path":["is_error"],"equals":true},{"path":["content"],"matches":"^Exit code [1-9]"}]},
 "tools":{"Read":{"kind":"read","target":["input","file_path"]},"Glob":{"kind":"read","target":["input","path"]},
   "Grep":{"kind":"read","target":["input","path"]},"Edit":{"kind":"edit","target":["input","file_path"]},
   "Write":{"kind":"edit","target":["input","file_path"]},"Bash":{"kind":"command","target":["input","command"]}},
 "model":{"where":[{"path":["type"],"equals":"assistant"}],"path":["message","model"]},
 "final":{"where":[{"path":["type"],"equals":"result"}],"path":["result"]}};
const AGY: StreamDef = {"call":{"where":[{"path":["step_update","step_type"],"equals":"tool"},{"path":["step_update","state"],"equals":"ACTIVE"}],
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
 "final":{"where":[{"path":["event"],"equals":"result"}],"path":["result","response"]}};

// The agy lines are from a real run of agy 1.6.7 on 2027-01-01, shortened.
const agyStep = (i: number, state: string, name: string, info: object) => JSON.stringify({ event: 'step_update',
  step_update: { conversation_id: 'c', step_index: i, state, step_type: 'tool', tool_name: name, tool_info: { name, ...info } } });
const claudeCall = (id: string, name: string, input: object) => JSON.stringify({ type: 'assistant',
  message: { model: 'claude-sonnet-5-6', content: [{ type: 'text', text: 'ok' }, { type: 'tool_use', id, name, input }] } });
const claudeResult = (id: string, content: unknown, is_error?: boolean) => JSON.stringify({ type: 'user',
  message: { content: [{ type: 'tool_result', tool_use_id: id, content, is_error }] } });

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
