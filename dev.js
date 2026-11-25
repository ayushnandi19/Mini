const { spawn } = require('child_process');
const path = require('path');

const isWin = process.platform === 'win32';
const npxCmd = isWin ? 'npx.cmd' : 'npx';
const nodeCmd = process.execPath;

console.log('\x1b[36m%s\x1b[0m', '═══════════════════════════════════════════════════════════════');
console.log('\x1b[36m%s\x1b[0m', '  🚀 Starting Team 16 PharmaFlow Full-Stack Environment        ');
console.log('\x1b[36m%s\x1b[0m', '  Backend:  http://localhost:5000                              ');
console.log('\x1b[36m%s\x1b[0m', '  Frontend: http://localhost:5173                              ');
console.log('\x1b[36m%s\x1b[0m', '═══════════════════════════════════════════════════════════════\n');

// 1. Start Server
const server = spawn(nodeCmd, ['--watch', 'src/server.js'], {
    cwd: path.resolve(__dirname, 'server'),
    stdio: 'pipe',
    shell: true
});

server.stdout.on('data', (data) => {
    process.stdout.write(`\x1b[34m[SERVER]\x1b[0m ${data}`);
});

server.stderr.on('data', (data) => {
    process.stderr.write(`\x1b[31m[SERVER ERROR]\x1b[0m ${data}`);
});

// 2. Start Client (Vite)
const client = spawn(npxCmd, ['vite'], {
    cwd: path.resolve(__dirname, 'client'),
    stdio: 'pipe',
    shell: true
});

client.stdout.on('data', (data) => {
    process.stdout.write(`\x1b[32m[CLIENT]\x1b[0m ${data}`);
});

client.stderr.on('data', (data) => {
    process.stderr.write(`\x1b[33m[CLIENT WARN]\x1b[0m ${data}`);
});

function cleanup() {
    console.log('\nShutting down server and client...');
    try { server.kill(); } catch (_) {}
    try { client.kill(); } catch (_) {}
    process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
