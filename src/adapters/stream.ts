import type { TestOutcome } from '../state/events.js';

/** Exactly one of `equals`, `not` and `matches` (a regular expression, tried on the first 200 characters). */
export interface Match { path: string[]; equals?: string | boolean; not?: string | boolean; matches?: string }

type CallKind = 'read' | 'edit' | 'command';
interface Pick { where: Match[]; path: string[] }

/** How to read the output of a tool that prints one JSON object per line while it works. */
export interface StreamDef {
  /** Path to the list of items in a line (claude). Without it the line itself is the only item (agy). */
  each?: string[];
  /** Paths in `call`, `result` and `tools` start at the item. */
  call: { where: Match[]; id: string[]; name: string[] };
  result: {
    where: Match[]; id: string[]; pass: Match[]; fail: Match[];
    /** Paths start at the line. When it holds the command is still running, so there is no outcome yet. */
    unfinished?: Match[];
  };
  tools: Record<string, { kind: CallKind; target: string[] }>;
  /** Paths in these two start at the line. */
  model?: Pick;
  final?: Pick;
}

export type StreamSignal =
  | { type: 'model'; model: string }
  | { type: 'call'; id: string; kind: CallKind; target: string | null }
  | { type: 'result'; id: string; outcome: TestOutcome }
  | { type: 'final'; text: string };

const KINDS: readonly string[] = ['read', 'edit', 'command'] satisfies CallKind[];

function at(node: unknown, path: string[]): unknown {
  for (const key of path) {
    if (!node || typeof node !== 'object' || Array.isArray(node) || !Object.hasOwn(node, key)) return undefined;
    node = (node as Record<string, unknown>)[key];
  }
  return node;
}

/** Some tools give text as a string, others as a list of blocks with a `text` field. */
function textOf(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (!Array.isArray(value)) return null;
  return value.map((block) => at(block, ['text'])).filter((t) => typeof t === 'string').join('');
}

/** Throws an error naming the field when the definition cannot be used. */
export function compileStream(where: string, def: StreamDef): (line: string) => StreamSignal[] {
  const bad = (field: string, problem: string): never => { throw new Error(`${where}${field} ${problem}`); };
  const object = (v: unknown, field: string): Record<string, unknown> =>
    v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : bad(field, 'phải là một đối tượng');
  const path = (v: unknown, field: string): string[] =>
    Array.isArray(v) && v.every((x) => typeof x === 'string') ? v : bad(field, 'phải là mảng chuỗi');

  const condition = (raw: unknown, field: string): ((node: unknown) => boolean) => {
    const m = object(raw, field);
    const p = path(m.path, `${field}.path`);
    const ops = (['equals', 'not', 'matches'] as const).filter((op) => m[op] !== undefined);
    if (ops.length !== 1) bad(field, 'phải có đúng một trong: equals, not, matches');
    const op = ops[0];
    const want = m[op];
    if (op !== 'matches') {
      if (typeof want !== 'string' && typeof want !== 'boolean') bad(`${field}.${op}`, 'phải là chuỗi hoặc true/false');
      return (node) => (at(node, p) === want) === (op === 'equals');
    }
    let re: RegExp;
    try {
      if (typeof want !== 'string') throw new Error('không phải chuỗi');
      re = new RegExp(want);
    } catch (err) {
      return bad(`${field}.matches`, `không phải biểu thức chính quy: ${(err as Error).message}`);
    }
    return (node) => {
      const text = textOf(at(node, p));
      return text !== null && re.test(text.slice(0, 200));
    };
  };
  const conditions = (raw: unknown, field: string): ((node: unknown) => boolean)[] =>
    Array.isArray(raw) ? raw.map((m) => condition(m, field)) : bad(field, 'phải là một mảng');
  const all = (raw: unknown, field: string) => {
    const list = conditions(raw, field);
    return (node: unknown) => list.every((c) => c(node));
  };
  /** An empty list says nothing about the outcome, so it never holds. */
  const proof = (raw: unknown, field: string) => {
    const list = conditions(raw, field);
    return (node: unknown) => list.length > 0 && list.every((c) => c(node));
  };
  const pick = (raw: unknown, field: string) => {
    if (raw === undefined) return () => null;
    const o = object(raw, field);
    const holds = all(o.where, `${field}.where`);
    const p = path(o.path, `${field}.path`);
    return (line: unknown) => (holds(line) ? textOf(at(line, p)) : null);
  };

  const top = object(def, '');
  const each = top.each === undefined ? null : path(top.each, '.each');
  const call = object(top.call, '.call');
  const isCall = all(call.where, '.call.where');
  const callId = path(call.id, '.call.id');
  const callName = path(call.name, '.call.name');
  const result = object(top.result, '.result');
  const isResult = all(result.where, '.result.where');
  const resultId = path(result.id, '.result.id');
  const passed = proof(result.pass, '.result.pass');
  const failed = proof(result.fail, '.result.fail');
  const unfinished = proof(result.unfinished ?? [], '.result.unfinished');
  const tools = new Map(Object.entries(object(top.tools, '.tools')).map(([name, raw]) => {
    const t = object(raw, `.tools.${name}`);
    if (!KINDS.includes(t.kind as string)) bad(`.tools.${name}.kind`, `phải là một trong: ${KINDS.join(', ')}`);
    return [name, { kind: t.kind as CallKind, target: path(t.target, `.tools.${name}.target`) }];
  }));
  const modelOf = pick(top.model, '.model');
  const finalOf = pick(top.final, '.final');

  const idOf = (item: unknown, p: string[]): string | null => {
    const id = at(item, p);
    return typeof id === 'string' || typeof id === 'number' ? String(id) : null;
  };

  return (text) => {
    let line: unknown;
    try {
      line = JSON.parse(text);
    } catch {
      return [];
    }
    const signals: StreamSignal[] = [];
    const model = modelOf(line);
    // claude calls the messages it makes up itself "<synthetic>".
    if (model && !model.startsWith('<')) signals.push({ type: 'model', model });

    const list = each ? at(line, each) : [line];
    for (const item of Array.isArray(list) ? list : []) {
      if (isCall(item)) {
        const id = idOf(item, callId);
        const name = at(item, callName);
        const tool = typeof name === 'string' ? tools.get(name) : undefined;
        if (id === null || !tool) continue;
        const target = at(item, tool.target);
        signals.push({ type: 'call', id, kind: tool.kind, target: typeof target === 'string' && target !== '' ? target : null });
      } else if (isResult(item)) {
        const id = idOf(item, resultId);
        const outcome = unfinished(line) ? 'unknown' : passed(item) ? 'pass' : failed(item) ? 'fail' : 'unknown';
        if (id !== null) signals.push({ type: 'result', id, outcome });
      }
    }

    const final = finalOf(line);
    if (final) signals.push({ type: 'final', text: final });
    return signals;
  };
}
