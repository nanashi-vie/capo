import type { StreamDef } from '../../src/adapters/stream.js';

export const CLAUDE: StreamDef = {"each":["message","content"],
 "call":{"where":[{"path":["type"],"equals":"tool_use"}],"id":["id"],"name":["name"]},
 "result":{"where":[{"path":["type"],"equals":"tool_result"}],"id":["tool_use_id"],
   "pass":[{"path":["is_error"],"not":true}],
   "fail":[{"path":["is_error"],"equals":true},{"path":["content"],"matches":"^Exit code [1-9]"}]},
 "tools":{"Read":{"kind":"read","target":["input","file_path"]},"Glob":{"kind":"read","target":["input","path"]},
   "Grep":{"kind":"read","target":["input","path"]},"Edit":{"kind":"edit","target":["input","file_path"]},
   "Write":{"kind":"edit","target":["input","file_path"]},"Bash":{"kind":"command","target":["input","command"]}},
 "model":{"where":[{"path":["type"],"equals":"assistant"}],"path":["message","model"]},
 "final":{"where":[{"path":["type"],"equals":"result"}],"path":["result"]}};
export const AGY: StreamDef = {"call":{"where":[{"path":["step_update","step_type"],"equals":"tool"},{"path":["step_update","state"],"equals":"ACTIVE"}],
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
export const agyStep = (i: number, state: string, name: string, info: object) => JSON.stringify({ event: 'step_update',
  step_update: { conversation_id: 'c', step_index: i, state, step_type: 'tool', tool_name: name, tool_info: { name, ...info } } });
export const claudeCall = (id: string, name: string, input: object) => JSON.stringify({ type: 'assistant',
  message: { model: 'claude-sonnet-5-6', content: [{ type: 'text', text: 'ok' }, { type: 'tool_use', id, name, input }] } });
export const claudeResult = (id: string, content: unknown, is_error?: boolean) => JSON.stringify({ type: 'user',
  message: { content: [{ type: 'tool_result', tool_use_id: id, content, is_error }] } });
