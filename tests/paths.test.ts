import { describe, it, expect } from 'vitest';
import { BLOCKED_MARKER, STATE_DIR, stateDir, userConfigDir } from '../src/paths.js';

describe('paths', () => {
  it('pins the data locations', () => {
    expect(STATE_DIR).toBe('.capo');
    expect(BLOCKED_MARKER).toBe('.capo-blocked.json');
    expect(stateDir('/r', 'runs', 'demo')).toBe('/r/.capo/runs/demo');
    expect(stateDir('/r')).toBe('/r/.capo');
    expect(userConfigDir('/h', 'verified.json')).toBe('/h/.config/capo/verified.json');
  });
});
