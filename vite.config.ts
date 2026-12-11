import { defineConfig } from 'vitest/config';
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

function buildHash(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'dev';
  }
}

/** Every page in labs/ (input lab, audio lab, sprite lab…) is built too, so it can be opened on a phone. */
function labPages(): Record<string, string> {
  const dir = resolve(import.meta.dirname, 'labs');
  if (!existsSync(dir)) return {};
  const pages: Record<string, string> = {};
  for (const file of readdirSync(dir)) {
    if (file.endsWith('.html')) pages[`lab-${file.replace(/\.html$/, '')}`] = resolve(dir, file);
  }
  return pages;
}

export default defineConfig({
  // Relative base: works at https://<user>.github.io/silly-point/ and survives a repo rename.
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_HASH__: JSON.stringify(buildHash()),
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    rollupOptions: {
      input: { main: resolve(import.meta.dirname, 'index.html'), ...labPages() },
    },
  },
  server: { host: true },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tools/**/*.test.ts'],
  },
});
