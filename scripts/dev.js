// Development: runs the API server (port 3000) and `ng serve` with live reload (port 4200) together.
import { spawn } from 'node:child_process';

const procs = [
  spawn('node', ['--watch', 'server.js'], { stdio: 'inherit', env: { ...process.env, PORT: '3000' } }),
  spawn('npx', ['ng', 'serve', '--proxy-config', 'proxy.conf.json', '--open'], { stdio: 'inherit' }),
];
const stop = () => { procs.forEach(p => p.kill('SIGTERM')); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
procs.forEach(p => p.on('exit', code => { if (code) stop(); }));
