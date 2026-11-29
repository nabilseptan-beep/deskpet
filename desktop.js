// جسر لمساعد ويندوز (helper.ps1): عملية PowerShell واحدة بتشتغل عند أول طلب وتفضل شغالة،
// أمر في كل سطر ورد في كل سطر.
const { spawn } = require('child_process');
const path = require('path');
const readline = require('readline');

let helper = null;
let stderr = '';
const waiting = []; // الأوامر المستنية رد، بالترتيب

function start() {
  const script = path.join(__dirname, 'helper.ps1');
  helper = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, String(process.pid)], { windowsHide: true });
  stderr = '';
  helper.stderr.setEncoding('utf8');
  helper.stderr.on('data', (chunk) => { stderr += chunk; });
  readline.createInterface({ input: helper.stdout }).on('line', (line) => {
    if (!line.startsWith('{')) return;
    const reply = JSON.parse(line);
    const { resolve, reject } = waiting.shift();
    if (reply.ok) resolve(reply.r);
    else reject(new Error(reply.error));
  });
  helper.on('close', () => {
    helper = null;
    for (const { reject } of waiting.splice(0)) reject(new Error(stderr.trim() || 'helper stopped'));
  });
}

// بيبعت أمر وبيرجّع الرد. الحروف غير الإنجليزية بتتبعت \uXXXX عشان ترميز الـstdin مايبوظهاش.
function call(cmd) {
  if (!helper) start();
  const line = JSON.stringify(cmd).replace(/[\u0080-￿]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return new Promise((resolve, reject) => {
    waiting.push({ resolve, reject });
    helper.stdin.write(`${line}\n`);
  });
}

const stop = () => helper && helper.kill();

module.exports = { call, stop };
