import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const virtualPython = path.join(
  root,
  'apps/intelligence/.venv',
  process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
);
const python = existsSync(virtualPython) ? virtualPython : 'python';
const child = spawn(python, process.argv.slice(2), { stdio: 'inherit', windowsHide: true });
child.on('error', () => {
  console.error(
    'Python could not start. Create the AI engine virtual environment and install its dependencies.',
  );
  process.exitCode = 1;
});
child.on('exit', (code) => {
  process.exitCode = code ?? 1;
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
