// Puts together what the production container runs: the standalone server of `next build`, its
// static files and the health check. The Dockerfile and the production test both use this script,
// so the test starts exactly what the image contains.
//
//   node scripts/assemble-runtime.mjs <target-folder>
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function assembleRuntime(target, root = process.cwd()) {
  const standalone = join(root, '.next', 'standalone');
  if (!existsSync(join(standalone, 'server.js'))) {
    throw new Error('No standalone server in .next/standalone. Set output: "standalone" and run "npm run build" first.');
  }
  const out = resolve(target);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(standalone, out, { recursive: true, verbatimSymlinks: true });
  cpSync(join(root, '.next', 'static'), join(out, '.next', 'static'), { recursive: true });
  if (existsSync(join(root, 'public'))) cpSync(join(root, 'public'), join(out, 'public'), { recursive: true });
  cpSync(join(root, 'scripts', 'healthcheck.mjs'), join(out, 'healthcheck.mjs'));
  // Never part of the runtime: local data and env files that may sit next to the build.
  for (const name of ['data', 'backups', '.env', '.env.local', '.env.production', '.env.production.local']) {
    rmSync(join(out, name), { recursive: true, force: true });
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const target = process.argv[2];
  if (!target) {
    console.error('Usage: node scripts/assemble-runtime.mjs <target-folder>');
    process.exit(2);
  }
  try {
    console.log(`Runtime assembled in ${assembleRuntime(target)}`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
