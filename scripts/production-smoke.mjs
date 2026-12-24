// Production test without Docker (#17): starts the runtime the image contains (see
// assemble-runtime.mjs) with its own data and backup folder, on different file systems when the
// machine has two, and checks start page, MCP access, health check, clean shutdown, data after a
// restart in a fresh runtime copy (a recreated container), backup and restore.
//
//   npm run build && npm run test:production
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { assembleRuntime } from './assemble-runtime.mjs';

const root = resolve(import.meta.dirname, '..');
const work = mkdtempSync(join(tmpdir(), 'runbook-production-'));
// A second file system for the backups if there is one (shared memory on Linux).
const otherFs = existsSync('/dev/shm') ? mkdtempSync(join('/dev/shm', 'runbook-backups-')) : null;
const dataDir = join(work, 'data');
const backupDir = otherFs ?? join(work, 'backups');
mkdirSync(dataDir, { recursive: true });
mkdirSync(backupDir, { recursive: true });

let failures = 0;
let server = null;
const check = (ok, label, detail = '') => {
  console.log(`${ok ? '✓' : '✗'} ${label}${!ok && detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
  return ok;
};

const freePort = () =>
  new Promise((done, fail) => {
    const probe = createServer();
    probe.once('error', fail);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });

async function start(runtime) {
  const port = await freePort();
  const child = spawn(process.execPath, ['server.js'], {
    cwd: runtime,
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      PORT: String(port),
      HOSTNAME: '127.0.0.1',
      TZ: 'Europe/Berlin',
      RUNBOOK_DATA_DIR: dataDir,
      RUNBOOK_BACKUP_DIR: backupDir,
      RUNBOOK_ALLOWED_HOSTS: 'runbook.example',
      NEXT_TELEMETRY_DISABLED: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  // Never leave a server behind, also when this script is cut off.
  const killOnExit = () => child.kill('SIGKILL');
  process.once('exit', killOnExit);
  child.once('exit', () => process.off('exit', killOnExit));
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  const exited = new Promise((done) => child.once('exit', (code, signal) => done({ code, signal })));
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 150; i++) {
    try {
      await fetch(`${base}/api/mcp`);
      return { child, base, port, exited, log: () => log };
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
    if (child.exitCode !== null) break;
  }
  child.kill('SIGKILL');
  throw new Error(`The server did not start.\n${log}`);
}

async function stop(s) {
  s.child.kill('SIGTERM');
  const timer = setTimeout(() => s.child.kill('SIGKILL'), 15000);
  const result = await s.exited;
  clearTimeout(timer);
  return result;
}

const post = (base, path, body) =>
  fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

let rpcId = 0;
async function mcp(base, method, params) {
  const response = await post(base, '/api/mcp', { jsonrpc: '2.0', id: ++rpcId, method, params });
  return response.json();
}
async function tool(base, name, args) {
  const answer = await mcp(base, 'tools/call', { name, arguments: args });
  return answer.result?.structuredContent ?? JSON.parse(answer.result?.content?.[0]?.text ?? 'null');
}

const milestonesOf = async (base) => (await tool(base, 'list_milestones', { projectId: 'smoke-test' }))?.milestones ?? [];

try {
  const first = assembleRuntime(join(work, 'runtime-1'), root);
  const extra = readdirSync(first).filter((n) => !['server.js', 'package.json', 'node_modules', '.next', 'public', 'healthcheck.mjs'].includes(n));
  check(extra.length === 0, 'runtime contains only the server, its packages and build output', extra.join(', '));
  if (otherFs) check(statSync(dataDir).dev !== statSync(backupDir).dev, 'data and backup folder lie on different file systems');
  else console.log('- only one file system available, backup folder lies on the same one');

  // First start
  server = await start(first);
  const home = await fetch(`${server.base}/`, { headers: { host: 'runbook.example' } });
  check(home.status === 200, 'start page answers under an allowed host name', `status ${home.status}`);
  const icon = await fetch(`${server.base}/favicon.ico`, { headers: { host: 'runbook.example' } });
  check(
    icon.status === 200 && /image\//.test(icon.headers.get('content-type') ?? ''),
    'browser tab icon is served (/favicon.ico)',
    `status ${icon.status} ${icon.headers.get('content-type')}`,
  );
  const health = spawnSync(process.execPath, ['healthcheck.mjs'], { cwd: first, env: { PATH: process.env.PATH, PORT: String(server.port) } });
  check(health.status === 0, 'health check reports a running server', String(health.stderr));

  const created = await post(server.base, '/api/projects', { name: 'Smoke Test', id: 'smoke-test' });
  check(created.status === 201, 'project created', `status ${created.status} ${await created.text()}`);
  const init = await mcp(server.base, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'smoke', version: '1' } });
  check(init.result?.serverInfo?.name === 'runbook', 'MCP access answers', JSON.stringify(init));
  await tool(server.base, 'create_milestone', { projectId: 'smoke-test', name: 'v1' });
  check((await milestonesOf(server.base)).some((m) => m.name === 'v1'), 'milestone created via MCP');

  const backup = await post(server.base, '/api/backups', {});
  const backupBody = await backup.json();
  check(backup.status === 201, 'backup written to the backup folder', JSON.stringify(backupBody));
  const backupName = backupBody.backup?.name;
  check(Boolean(backupName) && existsSync(join(backupDir, backupName)), 'backup file lies in the backup folder');

  await tool(server.base, 'create_milestone', { projectId: 'smoke-test', name: 'v2' });

  const firstPort = server.port;
  const stopped = await stop(server);
  server = null;
  check(stopped.code === 143 || stopped.signal === 'SIGTERM' || stopped.code === 0, 'server stops on SIGTERM', JSON.stringify(stopped));
  check(!existsSync(join(dataDir, 'runbook.db-wal')), 'database closed cleanly on stop (no journal left)');
  const healthDown = spawnSync(process.execPath, ['healthcheck.mjs'], { cwd: first, env: { PATH: process.env.PATH, PORT: String(firstPort) } });
  check(healthDown.status !== 0, 'health check reports a stopped server');

  // Recreated container: a fresh runtime copy, same folders
  const second = assembleRuntime(join(work, 'runtime-2'), root);
  rmSync(first, { recursive: true, force: true });
  server = await start(second);
  const names = (await milestonesOf(server.base)).map((m) => m.name).sort();
  check(JSON.stringify(names) === '["v1","v2"]', 'data is still there after the restart', JSON.stringify(names));

  // Restore across the two file systems
  if (backupName) {
    const restored = await post(server.base, `/api/backups/${encodeURIComponent(backupName)}/restore`, { confirm: 'RESTORE' });
    check(restored.status === 200, 'restore from the backup folder works', `status ${restored.status} ${await restored.text()}`);
    const after = (await milestonesOf(server.base)).map((m) => m.name);
    check(JSON.stringify(after) === '["v1"]', 'restored state is live', JSON.stringify(after));
    check(readdirSync(backupDir).some((n) => n.includes('pre-restore')), 'safety backup written before the restore');
  }
  const final = await stop(server);
  server = null;
  check(final.code === 143 || final.signal === 'SIGTERM' || final.code === 0, 'server stops again', JSON.stringify(final));
} catch (error) {
  check(false, 'production test ran through', error.stack ?? String(error));
} finally {
  if (server) {
    console.log(server.log());
    server.child.kill('SIGKILL');
  }
  rmSync(work, { recursive: true, force: true });
  if (otherFs) rmSync(otherFs, { recursive: true, force: true });
}

console.log(failures ? `\n${failures} production check(s) failed.` : '\nAll production checks passed.');
process.exitCode = failures ? 1 : 0;
