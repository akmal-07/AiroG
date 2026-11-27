import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it.each([
  [183_500, 0],
  [183_501, 1],
])('checks the %i-byte entry at the exact gate boundary', (size, exitStatus) => {
  const fixture = mkdtempSync(join(tmpdir(), 'airog-bundle-'));
  try {
    const scripts = join(fixture, 'scripts');
    const assets = join(fixture, 'dist', 'assets');
    mkdirSync(scripts);
    mkdirSync(assets, { recursive: true });
    const gate = join(scripts, 'check-bundle.mjs');
    copyFileSync(new URL('./check-bundle.mjs', import.meta.url), gate);
    writeFileSync(join(assets, 'index-test.js'), Buffer.alloc(size));
    const result = spawnSync(process.execPath, [gate], { encoding: 'utf8' });
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(exitStatus);
    expect(result.stdout + result.stderr).toContain(String(size));
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});
