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
  const child = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, String(process.pid)], { windowsHide: true });
  helper = child;
  stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    if (!line.startsWith('{')) return;
    const reply = JSON.parse(line);
    const { resolve, reject } = waiting.shift();
    if (reply.ok) resolve(reply.r);
    else reject(new Error(reply.error));
  });
  // العملية خلصت، أو ماشتغلتش أصلاً (powershell مرفوض أو مش موجود): الأوامر المستنية بتفشل والبرنامج يكمّل
  const ended = () => {
    if (helper !== child) return;
    helper = null;
    for (const { reject } of waiting.splice(0)) reject(new Error(stderr.trim() || 'helper stopped'));
  };
  child.on('error', (e) => {
    stderr = e.message;
    ended();
  });
  child.on('close', ended);
  child.stdin.on('error', () => {}); // كتابة لعملية ماتت: الفشل بيتبلّغ من ended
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
