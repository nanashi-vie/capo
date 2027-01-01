import { readFileSync } from 'node:fs';
import type { StreamDef } from '../../src/adapters/stream.js';

const builtin = (name: string): StreamDef =>
  JSON.parse(readFileSync(new URL(`../../src/adapters/builtin/${name}.json`, import.meta.url), 'utf8')).modes.work.stream;
export const CLAUDE = builtin('claude');
export const AGY = builtin('agy');

// The agy lines are from a real run of agy 1.6.7 on 2027-01-01, shortened.
export const agyStep = (i: number, state: string, name: string, info: object) => JSON.stringify({ event: 'step_update',
  step_update: { conversation_id: 'c', step_index: i, state, step_type: 'tool', tool_name: name, tool_info: { name, ...info } } });
export const claudeCall = (id: string, name: string, input: object) => JSON.stringify({ type: 'assistant',
  message: { model: 'claude-sonnet-5-6', content: [{ type: 'text', text: 'ok' }, { type: 'tool_use', id, name, input }] } });
export const claudeResult = (id: string, content: unknown, is_error?: boolean, tool_use_result?: object) => JSON.stringify({ type: 'user',
  message: { content: [{ type: 'tool_result', tool_use_id: id, content, is_error }] }, tool_use_result });
