// سيرفر MCP صغير (stdio) بيوصّل Claude Code بالبرنامج:
//   ask          طلب إذن (--permission-prompt-tool): البرنامج بيعرض كارت "اسمح / ارفض" في الشات
//   remember/forget  ذاكرة المساعد عن بيلي (ملف في البرنامج)
//   remind/watch/reminders/cancel  التنبيهات والمتابعة
//   layout       حفظ ترتيب الشبابيك المفتوحة باسم وفتحه تاني
//   team         يقسّم شغلانة كبيرة على مساعدين بيشتغلوا في نفس الوقت (كل مساعد Claude Code لوحده، وأدواته ask بس)
//   learn        يتفرّج على بيلي وهو بيعمل شغلانة مرة، يحفظها خطوات، ويكررها بعدين
//   meeting      يسجّل اجتماع أو مكالمة ويكتب اللي اتقال
//   point        يشاور لبيلي على مكان في الشاشة ويستناه يدوس عليه بنفسه
//   باقي الأدوات  التحكم في الشاشة: فتح برنامج، صورة، ماوس، كيبورد
// التنفيذ كله في البرنامج (main.js)؛ هنا تعريف الأدوات وتحويل النداء بس.
const http = require('http');
const readline = require('readline');

const why = { type: 'string', description: 'One short Egyptian-Arabic sentence the user reads before approving: what you are about to do' };
const num = { type: 'number' };
const tool = (name, description, properties, required) => ({ name, description, inputSchema: { type: 'object', properties, required } });

const TOOLS = [
  tool('ask', 'Ask the user to allow or deny a tool call', { tool_name: { type: 'string' }, input: { type: 'object' } }, ['tool_name', 'input']),
  tool('remember',
    'Save one short lasting note about the user in your memory (the notes are shown to you in every request under "الذاكرة"): a fact about him, his work, devices or folders, something he likes or dislikes, a correction he gave you, what his shorthand means, how he likes things done. One line in Egyptian Arabic, at most 200 characters. Never save passwords, keys, card or account numbers, or anything that only matters for the current request.',
    { note: { type: 'string' } }, ['note']),
  tool('remind',
    'Remind the user later: at that time the character alerts him with this text (shown in the chat, a chime, and spoken aloud). Give either minutes from now, or at as local time "YYYY-MM-DD HH:MM" (the current time is in your instructions under "الوقت دلوقتي"). repeat_minutes makes it recur (1440 = every day). Reminders survive restarts.',
    { text: { type: 'string', description: 'What to tell him, in Egyptian Arabic, as it should be said to him' }, minutes: num, at: { type: 'string' }, repeat_minutes: num },
    ['text']),
  tool('watch',
    'Tell the user when something happens (a download finishes, a program closes, a file appears). The app runs your PowerShell command every every_seconds (default 30, minimum 10) and alerts him with text the first time it exits with code 0; the first line it prints is shown too. The command must only read state, never change anything, and finish within 20 seconds. Example for "tell me when downloads finish": if (Get-ChildItem $env:USERPROFILE\\Downloads -Include *.crdownload,*.part -Recurse) { exit 1 }',
    { text: { type: 'string', description: 'What to tell him when it happens, in Egyptian Arabic' }, command: { type: 'string' }, every_seconds: num, why },
    ['text', 'command', 'why']),
  tool('reminders', 'List the active reminders and watches with their numbers.', {}, []),
  tool('cancel', 'Cancel a reminder or watch by its number (from reminders).', { id: num }, ['id']),
  tool('forget',
    'Delete from your memory every note that contains this text. Use it when the user says to forget something, and before saving the new version of a note that changed.',
    { note: { type: 'string' } }, ['note']),
  tool('layout',
    'Save or restore an arrangement of the user\'s open program windows on this computer. action "save": remember every open window (its program, position and size, and the page showing in each browser window) under name; use it when he has arranged his programs and says to save the arrangement, with the word he chose as the name (e.g. "صباح الخير"), then tell him what was saved. action "open": reopen the programs of that arrangement that are closed and put every window back in its place. action "delete" removes it, "list" shows the saved names. When the user says a saved name on its own, the app restores it by itself without asking you.',
    { action: { type: 'string', enum: ['save', 'open', 'delete', 'list'] }, name: { type: 'string' }, why },
    ['action', 'why']),
  tool('team',
    'Split a big job between helpers that work at the same time: up to 2 extra characters appear next to you, each does one part on its own (reading, searching the web, writing files, running commands; they have no mouse, keyboard or screen), and you get both results back together when they finish. Use it only when the job has parts that do not depend on each other and each would take a while (researching several suppliers, summarising several files). A helper knows nothing about this conversation, so put everything it needs in its task.',
    { tasks: { type: 'array', minItems: 1, maxItems: 2, items: { type: 'object', properties: { name: { type: 'string', description: 'Two or three Egyptian-Arabic words shown above the helper, e.g. "أسعار المورد الأول"' }, task: { type: 'string', description: 'The full instructions for this helper, in Egyptian Arabic' } }, required: ['name', 'task'] } }, why },
    ['tasks', 'why']),
  tool('learn',
    'Learn a task by watching the user do it once, then repeat it later. action "start": begin watching his screen and where he clicks (never what he types) while he does the task; a sign stays on the character. action "stop": stop watching; the result shows each click in order with a picture of the screen just before it, so you can write the task as clear numbered steps in Egyptian Arabic (what to open, what to click by its name, what gets typed or chosen), then call action "save" with the name he chose and those steps. action "do": get the saved steps of name so you carry them out now with the screen tools, looking at the screen before every click. action "delete" removes a saved task.',
    { action: { type: 'string', enum: ['start', 'stop', 'save', 'do', 'delete'] }, name: { type: 'string' }, steps: { type: 'string', description: 'For save: the numbered steps, one per line' }, why },
    ['action', 'why']),
  tool('meeting',
    'Record and write down a meeting or call for the user. action "start": begin recording what is said (the sound coming out of the computer plus the microphone) until he says it is over; a red recording sign stays on the character the whole time and the audio is sent to Gemini to be transcribed. Use it when he asks you to attend, record or take notes of a meeting or a call. action "stop": end the recording when he says the meeting is over; the result tells you where the full text is so you can summarise it.',
    { action: { type: 'string', enum: ['start', 'stop'] }, why },
    ['action', 'why']),
  tool('open',
    'Open an app, website or file on the user\'s Windows desktop, e.g. "chrome", "notepad", "calc", "https://youtube.com", "C:\\Users\\Pc\\Desktop\\report.xlsx". If the app is already running, its window is brought to the front. The on-screen character walks to the window that opens. Use this instead of Bash whenever the user asks to open something.',
    { target: { type: 'string' }, args: { type: 'string', description: 'Optional command-line arguments, e.g. a URL for a browser' }, why },
    ['target', 'why']),
  tool('screenshot',
    'Take a picture of the window the user is working in (the top window on the desktop). Coordinates for click and scroll are pixels in the most recent screenshot.',
    {}, []),
  tool('click',
    'Click at x,y (pixels in the most recent screenshot). The character goes to that spot and clicks it. Take a screenshot first, and another one afterwards to see the result.',
    { x: num, y: num, double: { type: 'boolean' }, right: { type: 'boolean' }, why },
    ['x', 'y', 'why']),
  tool('point',
    'Show the user where something is on his screen instead of doing it for him: the character goes to x,y (pixels in the most recent screenshot), circles that exact spot and says text, then waits until the user clicks there himself (up to 60 seconds). Use it when he asks where something is or how to do something himself, one step at a time: screenshot, point, then screenshot again and point at the next step. The result says whether he clicked.',
    { x: num, y: num, text: { type: 'string', description: 'At most 4 Egyptian-Arabic words the character says while pointing, e.g. "دوس هنا" or "اكتب الاسم هنا"' } },
    ['x', 'y', 'text']),
  tool('scroll',
    'Scroll the mouse wheel at x,y (pixels in the most recent screenshot).',
    { x: num, y: num, amount: { type: 'number', description: 'Wheel notches: positive scrolls down, negative up' } },
    ['x', 'y', 'amount']),
  tool('type',
    'Type text into the focused field of the top window (click the field first). Works for Arabic and English regardless of keyboard layout. A newline presses Enter.',
    { text: { type: 'string' }, why },
    ['text', 'why']),
  tool('key',
    'Press a key or shortcut in the top window, e.g. "enter", "esc", "ctrl+l", "ctrl+t", "alt+left", "f5", "space". Media keys work everywhere: "media_play_pause", "media_next", "media_prev", "volume_up", "volume_down", "volume_mute".',
    { keys: { type: 'string' }, why },
    ['keys', 'why']),
];

const reply = (id, result) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, result })}\n`);
const failed = { content: [{ type: 'text', text: 'DeskPet is not responding' }], isError: true };

// بينفّذ الأداة في البرنامج وبيرجّع نتيجتها زي ما هي
function callApp(name, args) {
  return new Promise((resolve) => {
    const req = http.request({
      host: '127.0.0.1',
      port: process.env.DESKPET_PORT,
      method: 'POST',
      headers: { 'x-deskpet': process.env.DESKPET_TOKEN, 'content-type': 'application/json' },
    }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve(res.statusCode === 200 ? JSON.parse(body) : failed));
    });
    req.on('error', () => resolve(failed));
    req.end(JSON.stringify({ tool: name, args }));
  });
}

readline.createInterface({ input: process.stdin }).on('line', async (line) => {
  const { id, method, params } = JSON.parse(line);
  if (id === undefined) return; // إشعار، مالوش رد
  if (method === 'initialize') {
    reply(id, {
      protocolVersion: params.protocolVersion,
      capabilities: { tools: {} },
      serverInfo: { name: 'deskpet', version: '1.0.0' },
    });
  } else if (method === 'tools/list') {
    reply(id, { tools: process.env.DESKPET_HELPER ? TOOLS.filter((t) => t.name === 'ask') : TOOLS }); // المساعد مالوش غير طلب الإذن
  } else if (method === 'tools/call') {
    reply(id, await callApp(params.name, params.arguments));
  } else {
    reply(id, {}); // ping
  }
});
