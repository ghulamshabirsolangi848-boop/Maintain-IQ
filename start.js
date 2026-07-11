const { spawn } = require('child_process');
const path = require('path');

console.log('=========================================');
console.log('Starting MaintainIQ Services concurrently...');
console.log('=========================================');

const serverDir = path.join(__dirname, 'server');
const clientDir = path.join(__dirname, 'client');

// Start backend
const serverProcess = spawn('npm', ['start'], { cwd: serverDir, shell: true, stdio: 'inherit' });

// Start frontend
const clientProcess = spawn('npm', ['run', 'dev'], { cwd: clientDir, shell: true, stdio: 'inherit' });

process.on('SIGINT', () => {
  console.log('\nShutting down MaintainIQ...');
  serverProcess.kill();
  clientProcess.kill();
  process.exit();
});
