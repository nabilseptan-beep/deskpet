// المخ: بيشغّل Claude Code المتسطب على الجهاز في الوضع الغير تفاعلي (claude -p)
// وبيقرا الأحداث اللي بيطلعها سطر بسطر (stream-json). بيشتغل بتسجيل الدخول بتاع Claude Code نفسه.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

// مكان Claude Code على الجهاز: النسخة المستقلة لو متسطبة، وإلا أحدث نسخة جوه تطبيق Claude، وإلا اللي في PATH.
// بيتحسب مع كل طلب، لأن تطبيق Claude بيغيّر فولدر النسخة مع كل تحديث.
function findClaude() {
  const exe = process.platform === 'win32' ? 'claude.exe' : 'claude';
  const local = path.join(os.homedir(), '.local', 'bin', exe);
  if (fs.existsSync(local)) return local;
  const root = path.join(process.env.APPDATA || '', 'Claude', 'claude-code');
  const bundled = fs.existsSync(root)
    ? fs.readdirSync(root, { recursive: true }).filter((file) => path.basename(file) === exe).map((file) => path.join(root, file))
    : [];
  bundled.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return bundled[0] || exe;
}

// بيرجّع العملية عشان نقدر نوقفها بـ kill(). onEvent بياخد واحد من:
//   { type: 'session', id }           بداية المحادثة (id بنكمّل بيه بعدين)
//   { type: 'text', text }            كلام من المساعد
//   { type: 'tool', name, input }     أداة بيستخدمها
//   { type: 'done', error, text }     خلّص (error = فشل أو اتوقف)
function ask({ prompt, cwd, mode, sessionId, mcpConfig, persona, onEvent }) {
  const args = [
    '-p',
    '--output-format', 'stream-json',
    '--verbose',
    '--permission-mode', mode,
    '--mcp-config', mcpConfig,
    '--permission-prompt-tool', 'mcp__deskpet__ask', // أي طلب إذن بيروح لـdeskpet-mcp.js
    '--allowedTools', 'mcp__deskpet__screenshot', 'mcp__deskpet__scroll', 'mcp__deskpet__point', 'mcp__deskpet__remember', 'mcp__deskpet__forget', 'mcp__deskpet__remind', 'mcp__deskpet__reminders', 'mcp__deskpet__cancel', // بص وتقليب وتشاور وذاكرة وتنبيهات من غير إذن (watch بيشغّل أمر فبياخد إذن)
    '--append-system-prompt', persona,
    '--disallowedTools', 'AskUserQuestion', // مفيش حد يجاوب أسئلته التفاعلية هنا، فيسأل بالكلام العادي
  ];
  if (sessionId) args.push('--resume', sessionId);

  // MCP_TOOL_TIMEOUT: كارت الإذن ممكن يستنى رد بيلي براحته (يوم كامل)
  // CLAUDE_CODE_DISABLE_AUTO_MEMORY: من غيرها Claude Code بيحفظ في ذاكرته هو (~/.claude/projects/.../memory) بدل remember بتاعتنا
  const child = spawn(findClaude(), args, { cwd, env: { ...process.env, MCP_TOOL_TIMEOUT: '86400000', CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' }, windowsHide: true });
  let buffer = '';
  let stderr = '';
  let finished = false;

  const finish = (error, text) => {
    if (finished) return;
    finished = true;
    onEvent({ type: 'done', error, text });
  };

  function handle(line) {
    let ev;
    try {
      ev = JSON.parse(line);
    } catch {
      return; // سطر مش JSON (تحذير مثلاً)
    }
    if (ev.type === 'system' && ev.subtype === 'init') {
      onEvent({ type: 'session', id: ev.session_id });
    } else if (ev.type === 'assistant' && !ev.parent_tool_use_id) {
      for (const block of ev.message.content) {
        if (block.type === 'text' && block.text.trim()) onEvent({ type: 'text', text: block.text });
        if (block.type === 'tool_use') onEvent({ type: 'tool', name: block.name, input: block.input });
      }
    } else if (ev.type === 'result') {
      // النص النهائي اتبعت قبل كده كـ text، فمش بنكرره إلا لو فيه خطأ
      finish(Boolean(ev.is_error), ev.is_error ? String(ev.result || ev.subtype) : '');
    }
  }

  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (line) handle(line);
    }
  });
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  child.on('error', (e) => finish(true, `مش قادر أشغّل Claude Code: ${e.message}`));
  child.on('close', () => finish(true, stderr.trim() || 'اتوقف'));

  child.stdin.end(prompt, 'utf8');
  return child;
}

module.exports = { ask, findClaude };
