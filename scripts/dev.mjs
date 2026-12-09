import { spawn } from 'node:child_process';
import process from 'node:process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

console.log('\x1b[36m%s\x1b[0m', '==================================================');
console.log('\x1b[36m%s\x1b[0m', '   COSMOSPHERE LOCALHOST DEVELOPMENT RUNNER       ');
console.log('\x1b[36m%s\x1b[0m', '==================================================');
console.log('Starting Backend API on http://localhost:4000 ...');
console.log('Starting Frontend UI  on http://localhost:5173 ...\n');

const spawnProcess = (cwd, script = 'dev') => {
  if (isWindows) {
    return spawn('cmd.exe', ['/c', 'npm', 'run', script], {
      stdio: ['ignore', 'inherit', 'inherit'],
      cwd,
      env: { ...process.env, FORCE_COLOR: '1' }
    });
  }
  return spawn('npm', ['run', script], {
    stdio: ['ignore', 'inherit', 'inherit'],
    cwd,
    env: { ...process.env, FORCE_COLOR: '1' }
  });
};

const server = spawnProcess(path.resolve(projectRoot, 'server'), 'dev');
const client = spawnProcess(path.resolve(projectRoot, 'client'), 'dev');

const cleanup = (code = 0) => {
  console.log('\nShutting down COSMOSPHERE local development processes...');
  try {
    if (server.pid) {
      if (isWindows) {
        spawn('taskkill', ['/pid', server.pid.toString(), '/f', '/t']);
      } else {
        server.kill('SIGTERM');
      }
    }
    if (client.pid) {
      if (isWindows) {
        spawn('taskkill', ['/pid', client.pid.toString(), '/f', '/t']);
      } else {
        client.kill('SIGTERM');
      }
    }
  } catch (err) {
    // Ignore shutdown error
  }
  process.exit(code);
};

server.on('error', (err) => {
  console.error('[Backend Server Error]:', err.message);
});

client.on('error', (err) => {
  console.error('[Frontend Client Error]:', err.message);
});

server.on('close', (code) => {
  if (code !== 0 && code !== null) {
    console.error(`[Backend Server exited with code ${code}]`);
    cleanup(code);
  }
});

client.on('close', (code) => {
  if (code !== 0 && code !== null) {
    console.error(`[Frontend Client exited with code ${code}]`);
    cleanup(code);
  }
});

process.on('SIGINT', () => cleanup(0));
process.on('SIGTERM', () => cleanup(0));
