const { spawn } = require('child_process');
const path = require('path');

const isWin = process.platform === 'win32';
const npxCmd = isWin ? 'npx.cmd' : 'npx';
const nodeCmd = 'node';

console.log('Starting PharmaFlow dev environment');
console.log('Backend:  http://localhost:5000');
console.log('Frontend: http://localhost:5173\n');

const server = spawn(nodeCmd, ['--watch', 'src/server.js'], {
    cwd: path.resolve(__dirname, 'server'),
    stdio: 'pipe',
    shell: true
});

server.stdout.on('data', (data) => {
    process.stdout.write(`[SERVER] ${data}`);
});

server.stderr.on('data', (data) => {
    process.stderr.write(`[SERVER ERROR] ${data}`);
});

const client = spawn(npxCmd, ['vite'], {
    cwd: path.resolve(__dirname, 'client'),
    stdio: 'pipe',
    shell: true
});

client.stdout.on('data', (data) => {
    process.stdout.write(`[CLIENT] ${data}`);
});

client.stderr.on('data', (data) => {
    process.stderr.write(`[CLIENT WARN] ${data}`);
});

function cleanup() {
    console.log('\nShutting down server and client...');
    try { server.kill(); } catch (_) {}
    try { client.kill(); } catch (_) {}
    process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
