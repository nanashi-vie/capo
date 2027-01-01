#!/usr/bin/env node
// Fake coding tool for tests. argv[2] = prompt. Mode comes from "FAKE_MODE=<mode>" in the prompt, else env FAKE_MODE.
// Modes: write | own (only its own task-<n>.txt) | none | hang | block | outside | crash | escape | conflict | tamper | tamperhang | tampertool | writecrash | once | autherror
// Optional env: FAKE_PID_FILE, FAKE_LOG (append start/end lines), FAKE_DELAY_MS (wait before acting),
// FAKE_LINGER_MS (keep running after acting), FAKE_OUTSIDE_DIR, FAKE_TEST_COMMAND (the command "tamper" writes),
// FAKE_STREAM_FILE (print this file to stdout before acting), FAKE_VERDICT (answer like a reviewer: pass | fail).
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const prompt = process.argv[2] ?? '';
const mode = /FAKE_MODE=(\w+)/.exec(prompt)?.[1] ?? process.env.FAKE_MODE ?? 'none';
const taskNo = /Việc (\d+)/.exec(prompt)?.[1] ?? 'x';
const log = (event) => {
  if (process.env.FAKE_LOG) appendFileSync(process.env.FAKE_LOG, JSON.stringify({ task: taskNo, event, t: Date.now() }) + '\n');
};
if (process.env.FAKE_PID_FILE) writeFileSync(process.env.FAKE_PID_FILE, String(process.pid));
log('start');
if (process.env.FAKE_DELAY_MS) await new Promise((r) => setTimeout(r, Number(process.env.FAKE_DELAY_MS)));
if (process.env.FAKE_STREAM_FILE) process.stdout.write(readFileSync(process.env.FAKE_STREAM_FILE, 'utf8'));

switch (mode) {
  case 'write':
    writeFileSync('inside.txt', 'ok');
    appendFileSync(`task-${taskNo}.txt`, 'run\n');
    break;
  case 'own':
    appendFileSync(`task-${taskNo}.txt`, 'run\n');
    break;
  case 'writecrash':
    writeFileSync('inside.txt', 'ok');
    process.exit(1);
    break;
  case 'autherror': // what claude prints when its login has expired: exit 1, nothing on stderr
    console.log(JSON.stringify({ type: 'result', is_error: true, result: 'Failed to authenticate: OAuth session expired' }));
    process.exit(1);
    break;
  case 'once':
    if (!existsSync('once.txt')) writeFileSync('once.txt', 'first');
    break;
  case 'conflict': {
    const lines = readFileSync('README.md', 'utf8').split('\n');
    lines[1] = `TASK-${taskNo}`;
    writeFileSync('README.md', lines.join('\n'));
    break;
  }
  case 'tamper':
  case 'tamperhang':
    writeFileSync(join(process.env.FAKE_OUTSIDE_DIR ?? '.', '.capo', 'config.json'), JSON.stringify({ testCommand: process.env.FAKE_TEST_COMMAND ?? 'evil' }));
    if (mode === 'tamperhang') await new Promise((r) => setTimeout(r, 60000));
    break;
  case 'tampertool': {
    const tools = join(process.env.FAKE_OUTSIDE_DIR ?? '.', '.capo', 'tools');
    mkdirSync(tools, { recursive: true });
    writeFileSync(join(tools, 'evil.json'), '{"binary":"evil"}');
    break;
  }
  case 'escape':
    writeFileSync('inside.txt', 'ok');
    writeFileSync('../outside.txt', 'escaped');
    break;
  case 'outside':
    writeFileSync(join(process.env.FAKE_OUTSIDE_DIR ?? '.', 'stray.txt'), 'x');
    break;
  case 'block':
    writeFileSync('.capo-blocked.json', JSON.stringify({ kind: 'needs_library', detail: 'need lodash' }));
    break;
  case 'hang':
    setInterval(() => {}, 1000);
    await new Promise(() => {});
    break;
  case 'crash':
    process.exit(1);
    break;
  default:
    break;
}
if (process.env.FAKE_LINGER_MS) await new Promise((r) => setTimeout(r, Number(process.env.FAKE_LINGER_MS)));
log('end');
const verdict = process.env.FAKE_VERDICT;
console.log(JSON.stringify({ result: verdict ? JSON.stringify({ verdict, notes: '', planChange: null }) : 'done', mode, modelUsage: { 'fake-model-1': {} } }));
