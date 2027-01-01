import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileTool, type ToolDefinition } from '../../src/adapters/definition.js';
import type { StreamDef } from '../../src/adapters/stream.js';
import type { Adapter } from '../../src/adapters/types.js';

export const FAKE_TOOL_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'fake-tool.mjs');

interface FakeOptions {
  review?: boolean; isolation?: 'trusted' | 'verify'; maxParallel?: number; extraEnv?: Record<string, string>;
  stream?: StreamDef;
}

export function fakeDefinition(mode: string, opts: FakeOptions = {}): ToolDefinition {
  const modeDef = { args: [FAKE_TOOL_PATH, '{prompt}'] };
  return {
    binary: process.execPath,
    isolation: opts.isolation ?? 'trusted',
    ...(opts.maxParallel !== undefined ? { maxParallel: opts.maxParallel } : {}),
    env: { FAKE_MODE: mode, ...opts.extraEnv },
    modelFrom: { path: ['modelUsage'], firstKey: true },
    modes: { work: { ...modeDef, ...(opts.stream ? { stream: opts.stream } : {}) }, ...(opts.review ? { review: modeDef } : {}) },
  };
}

export function fakeAdapter(name: string, mode: string, opts: FakeOptions = {}): Adapter {
  return compileTool(name, fakeDefinition(mode, opts));
}
