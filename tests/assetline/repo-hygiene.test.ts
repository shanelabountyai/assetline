import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// Review fix (D-066): CLAUDE.md hard rule ".env and .env*.local stay ignored". `.env.*` alone misses e.g. `.env-x.local`.
describe('.gitignore', () => {
  it.each(['.env', '.env.local', '.env.test', '.env.development.local', '.env-x.local', '.envx.local'])('ignores %s', (path) => {
    const r = spawnSync('git', ['check-ignore', '-q', '--no-index', path], { encoding: 'utf8' });
    expect(r.status, `${path} is not ignored`).toBe(0);
  });

  it('keeps .env.example tracked', () => {
    expect(spawnSync('git', ['check-ignore', '-q', '--no-index', '.env.example']).status).toBe(1);
  });
});
