const { app, BrowserWindow, Menu, Tray, ipcMain, screen, dialog, shell, desktopCapturer, safeStorage, globalShortcut, powerMonitor, session } = require('electron');
const os = require('os');
const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');
const readline = require('readline');
const { spawn, execFile } = require('child_process');
const brain = require('./brain');
const desk = require('./desktop');
const voice = require('./voice');
const tasks = require('./tasks');

// كل شكل له نسخة كرتون (id) ونسخة 3D (3d-id)
const LOOKS = [
  ['casual', 'كاجوال'],
  ['fedora', 'الفيدورا'],
  ['boss', 'المدير'],
  ['genie', 'الجني'],
  ['mini', 'راس بيلي'],
  ['astro', 'رائد فضاء'],
];
// أشكال موجودة 3D بس
const ONLY_3D = [
  ['zeus', 'زيوس'],
  ['thor', 'ثور'],
  ['pajama', 'بيجامة'],
];
const SIZES = [
  ['small', 'صغير', 0.5],
  ['medium', 'وسط', 0.75],
  ['large', 'كبير', 1],
];
// مستويات الصلاحيات = أوضاع الصلاحيات بتاعة Claude Code
const MODES = [
  ['default', 'يسألني قبل أي تعديل أو أمر'],
  ['acceptEdits', 'يعدّل الملفات لوحده، ويسأل على الأوامر'],
  ['bypassPermissions', 'كل الصلاحيات من غير ما يسأل'],
];
// بعد قد إيه يرجع الأرض لو متساب في الهوا من غير شغل (بالثواني، 0 = ما يرجعش)
const RETURNS = [
  [30, '30 ثانية'],
  [60, 'دقيقة'],
  [300, '5 دقايق'],
  [0, 'ما يرجعش'],
];
const WIN_W = 260;
const RING = 96; // مقاس شباك الدايرة اللي بيشاور بيها
const POINT_WAIT_MS = 60000; // بيستنى بيلي يدوس على اللي شاورله عليه
// تسجيل الاجتماع: كل دقيقتين حتة بتتبعت تتكتب، و10 دقايق سكوت = الاجتماع خلص (المتغيرين للاختبار بس)
const MEETING_PART_MS = Number(process.env.DESKPET_MEETING_PART_MS) || 120000;
const MEETING_QUIET_MS = Number(process.env.DESKPET_MEETING_QUIET_MS) || 600000;
// "اتعلّم مني": أقصى عدد دوسات في الشغلانة، وأقصى مدة للفرجة (المتغير للاختبار بس)
const LESSON_STEPS = 15;
// فريق الكاركترات: أقصى عدد مساعدين، وأقصى وقت للواحد
const TEAM_MAX = 2;
const TEAM_MS = 600000;
const HELPER = `أنت مساعد تاني شغال لبيلي على جهازه (ويندوز). زميلك الأساسي مدّيك شغلانة واحدة محددة تعملها لوحدك وترجّعله نتيجتها.
- اعمل المطلوب بس، وفي الآخر اكتب النتيجة باختصار وبالعامية المصرية: اللي لقيته أو عملته، وأي حاجة ماقدرتش عليها.
- تقدر تقرا وتكتب ملفات وتشغّل أوامر وتدوّر على النت، بس مالكش ماوس ولا كيبورد ولا شاشة.
- ماتسألش أسئلة: لو حاجة ناقصة اعمل اللي تقدر عليه وقول الناقص إيه.
- ماتمسحش حاجة ولا تكتب فوق ملف موجود ولا تبعت ولا تشتري ولا تكتب باسوردات، إلا لو الشغلانة قايلة كده بالنص.`;
const LESSON_MS = Number(process.env.DESKPET_LESSON_MS) || 300000;
const WIN_H = 320;
const CHAT_W = 380;
const CHAT_H = 500;
const SPEED = 110; // بكسل في الثانية
const GRAVITY = 2400; // بكسل في الثانية²
const SIT_AFTER_MS = 25 * 1000; // يتمشى شوية من غير شغل وبعدين يروح يقعد على مكتبه
const NAP_AFTER_MS = 150 * 1000; // وبعد دقيقتين ونص من غير شغل ينام عليه
// أجهزة بيلي باسم الكمبيوتر: كل نسخة بتعرف منه هي في المكتب ولا البيت (وبيتغير من القايمة ← الإعدادات ← الجهاز ده)
const PLACES = { 'nabil-septan': 'المكتب', 'nabil-officepc': 'البيت' };
const DROP_KEEP_MS = 5 * 60 * 1000; // الملفات المرمية عليه بتفضل معاه لحد أول طلب، ولحد 5 دقايق
const LIFE_EVERY_MS = 5000; // كل قد إيه بيبص بيلي بيعمل إيه
const AWAY_AFTER_S = 300; // 5 دقايق من غير ماوس ولا كيبورد = بيلي مش على الجهاز
const BACK_AFTER_MS = 15 * 60 * 1000; // غاب أكتر من كده ورجع: يسلّم عليه
const BORED_AFTER_MS = 60 * 60 * 1000; // بيلي قاعد وسايبه ساعة من غير ما يكلمه: يزهق
const PERCH_MS = 90 * 1000; // بيقف فوق الشباك قد كده وبعدين ينط ينزل
const PEEK_MS = 4500; // بيطل من جنب الشاشة قد كده وبعدين يرجع
const PEEK_CHANCE = 0.1; // وهو بيتمشى: احتمال إنه يروح يطل من الجنب بدل ما يتمشى
const MOOD_MS = 3000; // فرحته أو لخبطته بعد ما الطلب يخلص بتفضل قد كده
// اللي بيتكتب فوق راسه وهو شغال، حسب الأداة اللي المساعد بيستخدمها
const THINKING = '💭 بيفكر';
const DOING = {
  Bash: '⚙️ بينفّذ أمر', PowerShell: '⚙️ بينفّذ أمر', Write: '📝 بيكتب ملف', Edit: '📝 بيعدّل ملف', Read: '📄 بيقرا', Glob: '🔎 بيدوّر', Grep: '🔎 بيدوّر',
  WebFetch: '🌐 على النت', WebSearch: '🌐 بيبحث', mcp__deskpet__open: '🚀 بيفتح', mcp__deskpet__screenshot: '👀 بيبص', mcp__deskpet__click: '🖱️ بيدوس',
  mcp__deskpet__scroll: '🖱️ بيقلّب', mcp__deskpet__type: '⌨️ بيكتب', mcp__deskpet__key: '⌨️ بيدوس زرار', mcp__deskpet__meeting: '🎙️ الاجتماع',
  mcp__deskpet__learn: '🎓 بيتعلّم', mcp__deskpet__team: '👥 بيوزّع الشغل', mcp__deskpet__remind: '⏰ تنبيه', mcp__deskpet__watch: '⏰ متابعة',
  mcp__deskpet__remember: '🧠 بيحفظ', mcp__deskpet__forget: '🧠 بينسى', mcp__deskpet__layout: '🪟 بيرتّب',
};
const SEAT = 14; // رجليه نازلة قد كده على حافة الشباك
const VIDEO = /\b(YouTube|Netflix|Shahid|Prime Video|Twitch|VLC|Plex|Media Player)\b|Disney\+|\.(mp4|mkv|avi)\b/i; // عنوان شباك فيه حاجة بتتشاف
const HOTKEY = 'Control+Alt+B'; // "كلّمني بالصوت" من أي مكان
const LOOK_HOTKEY = 'Control+Alt+G'; // "بص على اللي قدامي": بيسمع السؤال، والمساعد بياخد صورة للشاشة الأول
const LOOK = 'بيلي بيسأل عن اللي ظاهر قدامه على الشاشة دلوقتي: خد screenshot الأول وبعدين رد عليه.\n\n';
const REPO = 'nabilseptan-beep/deskpet';
const SYNC_REPO = 'nabilseptan-beep/deskpet-sync'; // ريبو خاص فيه ذاكرة بيلي المشتركة بين أجهزته
const SYNC_EVERY_MS = 5 * 60 * 1000; // الإصدارات الجديدة بتنزل من هنا
// التشغيل مع فتح ويندوز (نفس القيم في القراية والكتابة). من الفولدر: Electron ومعاه فولدر البرنامج. متسطب: DeskPet.exe لوحده.
// Electron بيحط علامات التنصيص حوالين المسار بنفسه، واسم القيمة في سجل ويندوز هو الـAppUserModelId (من غيره بتبقى electron.app.Electron).
app.setAppUserModelId('com.nabilseptan.deskpet');
const LOGIN = { path: process.execPath, args: app.isPackaged ? [] : [__dirname] };
// كلمة النداء: محرك ويندوز بيسمعها بالإنجليزي، فلازم تتكتب بحروف إنجليزي (أكتر من صيغة بينهم |).
// beely = "بيلي" بالنطق العربي؛ من غيرها المحرك بيفوّت نص المرات لما الكلمة تتقال بلكنة.
// clap = تسقيفتين بدل الكلمة: بيتسمعوا في شباك الشات (renderer/clap.js) مش بمحرك ويندوز.
const WAKES = [['', 'مقفول'], ['clap', 'تسقيفتين'], ['jarvis', 'Jarvis'], ['computer', 'Computer'], ['billy|ya billy|hey billy|beely|ya beely', 'بيلي / Billy']];
const SELFTEST = process.argv.includes('--selftest');

let win;
let chatWin;
let settings = { skin: 'casual', size: 'medium', mode: 'default', cwd: '', returnAfter: 30, voice: 'ar-eg-techagent-12', wake: '' };
let settingsFile;

// حالة الكاركتر: idle | walk | work | sleep | held (متشال بالماوس) | fall (نازل على الأرض) | go (رايح لمكان شغل على الشاشة)
let state = 'idle';
let dir = 1;
let x = 0;
let y = 0;
let vy = 0;
let vx = 0; // سرعة جانبية لما يترمي
let fling = { x: 0, y: 0, at: 0, vx: 0, vy: 0 }; // حركة الإيد وهو متشال (عشان الرمية)
let lookUntil = 0; // لحد الوقت ده الطلب الجاي عن اللي ظاهر على الشاشة
let update = null; // { version, file } لو فيه إصدار أحدث نزل وجاهز يتسطب
let air = false; // محطوط في الهوا بعيد عن الأرض
let targetX = 0;
let afterArrive = 'idle';
let idleUntil = 0;
let wakeAt = Date.now();
let lastTouch = Date.now(); // آخر مرة اتلمس أو اتكلم أو خلّص شغل
let hovered = false;
let dragFrom = null; // مكان الشباك لحظة ما اتمسك
let afterFall = wake; // بيتنفذ أول ما يلمس الأرض
let goal = null; // المشوار الحالي في حالة go: منين ولفين وفي قد إيه
let chatRight = false; // الشات على يمين الكاركتر (لما بيقف على يمين نقطة هيدوس عليها) بدل شماله
let quitting = false;
let lastTick = Date.now();
let timer;

// المخ والصلاحيات
let job = null; // عملية Claude Code الشغالة دلوقتي
let sessionId = null;
let mcpConfigFile;
let permPort = 0;
const permToken = crypto.randomUUID();
const pending = new Map(); // طلبات إذن مستنية رد: id → answer(allow)
let permSeq = 0;

// الصوت
let voiceKeyFile; // مفتاح Gemini، متخزن مشفّر
let listening = false; // المايك شغال
let spoken = false; // الطلب الحالي جه بالصوت، فالرد النهائي يتنطق
let lastText = ''; // آخر كلام قاله المساعد في الطلب الحالي
let waker = null; // عملية wake.ps1 اللي بتسمع كلمة النداء
let tray = null; // الأيقونة اللي جنب الساعة
let memoryFile = ''; // ذاكرة المساعد عن بيلي (ملف نصي بيلي يقدر يفتحه ويعدّله)
let pokedAt = 0; // آخر مرة رد على الماوس
let greeted = ''; // اليوم اللي سلّم فيه على بيلي
let schedule = null; // التنبيهات والمتابعة (tasks.js)، بتبدأ لما الشات يجهز
let quietUntil = 0; // النداء بيتجاهل لحد الوقت ده + نص ثانية: الكاركتر نفسه بيتكلم، أو النداء لسه مسموع حالاً
let dropped = { paths: [], until: 0 }; // ملفات بيلي رماها عليه، مستنية الطلب الجاي
let historyFile = ''; // آخر طلبات بيلي (سطر لكل طلب): ملخص الصبح بيعرف منه كان شغال على إيه
let skillsFile = ''; // الشغلانات اللي اتعلّمها على الجهاز ده: { الاسم: الخطوات }
let layoutsFile = ''; // ترتيبات الشبابيك المحفوظة على الجهاز ده: { الاسم: [شبابيك] }

// حياته مع بيلي: بيبص كل شوية بيلي موجود ولا لأ، وإيه الشباك اللي قدامه
let lifeAt = 0; // معاد البصة الجاية
let present = true; // بيلي على الجهاز (فيه ماوس أو كيبورد من قريب)
let awaySince = 0; // من إمتى وهو مش على الجهاز
let watching = false; // قدام بيلي فيديو
let spot = null; // الشباك اللي قدام بيلي لو ينفع يقف فوقه: { hwnd, x, y, rx, ry } مكان الكاركتر ومكان الشباك
let perch = null; // واقف فوق شباك: { hwnd, dx, dy, until } مكانه بالنسبة لركن الشباك، ولحد إمتى
let perchAt = 0; // معاد السؤال الجاي عن مكان الشباك اللي واقف عليه
let sleptAt = 0; // نام إمتى
let napFor = 0; // وهيصحى لوحده بعد قد إيه
let probeAt = 0; // معاد السؤال الجاي: الماوس فوق رسمة الكاركتر؟
let doing = ''; // اللي مكتوب فوق راسه وهو شغال (فاضي = مش شغال)
let mood = ''; // تعبير مؤقت بعد ما الطلب يخلص: happy أو oops، لحد moodUntil
let moodUntil = 0;
let peekUntil = 0; // بيطل من جنب الشاشة لحد إمتى

function loadSettings() {
  settingsFile = path.join(app.getPath('userData'), 'settings.json');
  try {
    Object.assign(settings, JSON.parse(fs.readFileSync(settingsFile, 'utf8')));
  } catch {
    // أول تشغيل: مفيش ملف إعدادات لسه
  }
  if (!settings.cwd) settings.cwd = app.getPath('home');
}

function saveSettings() {
  fs.writeFileSync(settingsFile, JSON.stringify(settings));
}

// الشاشة اللي الكاركتر عليها دلوقتي (ممكن يتشال لشاشة تانية)
const area = () => (win ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay()).workArea;
const floorY = () => area().y + area().height - WIN_H;
const minX = () => area().x;
const maxX = () => area().x + area().width - WIN_W;
const homeX = () => maxX() - 24;
const clampX = (v) => Math.max(minX(), Math.min(maxX(), v));
const scale = () => SIZES.find((s) => s[0] === settings.size)[2];
const chatOpen = () => !chatWin.isDestroyed() && chatWin.isVisible();
// setBounds بمقاس ثابت: setPosition المتكرر بيكبّر الشباك لما تكبير الشاشة مش 100%
const place = () => {
  win.setBounds({ x: Math.round(x), y: Math.round(y), width: WIN_W, height: WIN_H });
  if (chatOpen()) positionChat(); // الشات ماشي معاه
};

// الشكل اللي بيترسم: اللي بيلي مختاره، أو في "تلقائي" حسب المكان والوقت (بدلة في المكتب، وفي البيت لبس البيت وبيجامة بعد نص الليل)
const look = () => (settings.skin !== 'auto' ? settings.skin : site() === 'المكتب' ? '3d-boss' : night() ? '3d-pajama' : '3d-casual');

// مناسبات السنة: حاجة صغيرة بتقف جنبه (فانوس في رمضان، بالونات في العيدين، علم الإمارات في عيد الاتحاد، زينة في راس السنة)
const HIJRI = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', day: 'numeric' });
function occasion(now = new Date()) {
  const hijri = Object.fromEntries(HIJRI.formatToParts(now).map((part) => [part.type, Number(part.value)]));
  const date = now.getMonth() * 100 + now.getDate(); // 1102 = 2 ديسمبر
  if (hijri.month === 9) return 'lantern';
  if ((hijri.month === 10 && hijri.day <= 3) || (hijri.month === 12 && hijri.day >= 10 && hijri.day <= 13)) return 'balloons';
  if (date === 1102 || date === 1103) return 'flag';
  if (date === 1131 || date === 1) return 'party';
  return '';
}

// تعبيره دلوقتي: فرحان أو متلخبط بعد ما خلص، بيفكر وهو مستني المساعد، ونعسان بالليل وهو فاضي
const feeling = () => (Date.now() < moodUntil ? mood : job ? (doing === THINKING ? 'think' : '') : night() && (state === 'idle' || state === 'sit') ? 'sleepy' : '');

function send(extra) {
  if (!win || win.isDestroyed()) return;
  // وهو رايح لمكان (go) بيترسم ماشي، ووهو بيشاور أو بيطل من جنب الشاشة بيترسم واقف (مش قاعد على مكتبه)
  const shown = state === 'go' ? 'walk' : state === 'peek' ? 'idle' : state;
  win.webContents.send('pet', { state: pointing ? 'idle' : shown, dir, skin: look(), scale: scale(), air: !perch && y < floorY() - 4, listening, say: pointing, doing, mood: feeling(), occasion: occasion(), recording: meeting ? 'بيسجّل' : lesson ? 'بيتعلّم' : '', ...extra });
}

// ---- حياة الكاركتر: حركات لمرة واحدة (act) وفقاعات (emote) بترسمها pet.js ----
const night = () => new Date().getHours() < 6; // بالليل بينعس أسرع
// وهو فاضي: [حركة, فقاعة]
const FIDGETS = [['stretch', '🥱'], ['dance', '🎵'], ['look', '👀'], ['jump', ''], ['spin', ''], ['bow', ''], ['', '☕'], ['', '💭']];
// وهو قاعد على مكتبه
const DESK_FIDGETS = [['nod', '⌨️'], ['', '☕'], ['', '💭'], ['nod', '🎧'], ['look', '📱'], ['', '📖']];
// وهو بيتفرج مع بيلي على فيديو
const WATCH_FIDGETS = [['', '🍿'], ['nod', '🍿'], ['', '😂'], ['', '😮'], ['look', '👀'], ['', '🥤']];
// وبيلي قاعد وسايبه من بدري
const BORED_FIDGETS = [['', '😒'], ['', 'زهقت 😩'], ['look', 'مفيش شغل؟ 🙄'], ['spin', '🤹'], ['shake', 'إحم إحم 👀'], ['', '🥱']];
const bored = () => present && !watching && Date.now() - lastTouch > BORED_AFTER_MS;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
let chimedHour = new Date().getHours(); // آخر ساعة قال وقتها
function greeting() {
  const hour = new Date().getHours();
  if (hour < 5) return 'لسه صاحي؟ 🌙';
  if (hour < 12) return 'صباح الخير ☀️';
  return hour < 18 ? 'أهلاً يا بيلي 👋' : 'مساء الخير 🌙';
}

function setState(next) {
  if (next === 'sleep' && state !== 'sleep') {
    sleptAt = Date.now();
    napFor = (8 + Math.random() * 7) * 60 * 1000; // لو بيلي على الجهاز بيصحى لوحده بعد 8 لـ15 دقيقة
  }
  if (next !== 'idle') perch = null; // أي حاجة غير الوقفة العادية بتنزّله من فوق الشباك
  state = next;
  if (next === 'idle') idleUntil = Date.now() + 2000 + Math.random() * 4000;
  if (next === 'peek') peekUntil = Date.now() + PEEK_MS;
  send(next === 'peek' ? { act: 'look', emote: '👀' } : undefined);
}

function walkTo(tx, then) {
  targetX = clampX(tx);
  afterArrive = then;
  if (Math.abs(targetX - x) < 2) return setState(then);
  dir = targetX > x ? 1 : -1;
  setState('walk');
}

function wake() {
  wakeAt = lastTouch = Date.now();
  if (!win.isDestroyed() && x !== clampX(x)) return walkTo(x, job ? 'work' : 'idle'); // كان بيطل من بره الشاشة: يرجع جوه الأول (والشباك لسه موجود: البرنامج مش بيقفل)
  setState(job ? 'work' : 'idle');
}

// حافة الشاشة الأقرب له لو ينفع يطل منها (مفيش شاشة تانية وراها): بيرجّع مكانه هناك ونصه بره، أو null
function peekSpot() {
  const a = area();
  const right = x + WIN_W / 2 > a.x + a.width / 2;
  const edge = right ? a.x + a.width : a.x - 1;
  const beyond = screen.getAllDisplays().some((d) => edge >= d.bounds.x && edge < d.bounds.x + d.bounds.width && d.bounds.y < a.y + a.height && d.bounds.y + d.bounds.height > a.y);
  return beyond ? null : right ? maxX() + WIN_W / 2 : minX() - WIN_W / 2;
}

// زي wake بس من نفسه (صحي لوحده، نزل من فوق شباك): مابيتحسبش إن بيلي لمسه
function rest() {
  wakeAt = Date.now();
  setState(job ? 'work' : 'idle');
}

// ينزل من الهوا على الأرض وبعدين يعمل then
function drop(then) {
  vy = 0;
  vx = 0;
  afterFall = then;
  setState('fall');
}

function goHome() {
  chatRight = false;
  wake();
  walkTo(homeX(), 'idle');
}

// يروح بسرعة لمكان على الشاشة (حتى لو في الهوا). بيرجّع مدة المشوار بالملّي ثانية.
function go(tx, ty, right = false) {
  chatRight = right;
  const dist = Math.hypot(tx - x, ty - y);
  if (dist < 8) return 0;
  goal = { x0: x, y0: y, x1: tx, y1: ty, t0: Date.now(), ms: Math.max(150, Math.min(700, dist / 2.5)) };
  dir = tx > x ? 1 : -1;
  setState('go');
  return goal.ms;
}

// يقف جنب نقطة من غير ما يغطيها: على يمينها لو فيه مكان له وللشات، وإلا على شمالها
function goBeside(p) {
  const a = screen.getDisplayNearestPoint(p).workArea;
  const right = p.x + 20 + WIN_W + CHAT_W - 40 <= a.x + a.width;
  const s = scale();
  // النقطة قصاد نص جسمه، وهو كله جوه الشاشة
  const ty = Math.max(a.y - WIN_H + 300 * s, Math.min(a.y + a.height - WIN_H, p.y - WIN_H + 150 * s));
  return go(right ? p.x + 20 : p.x - 20 - WIN_W, ty, right);
}

// يقف على الأرض جنب شباك: بره على يمينه، أو على شماله، أو جواه عند الركن لو مالي الشاشة
function goToWindow(r) {
  const a = screen.getDisplayMatching(r).workArea;
  let tx = r.x + r.width;
  if (tx + WIN_W > a.x + a.width) tx = r.x - WIN_W;
  if (tx < a.x) tx = r.x + r.width - WIN_W;
  return go(Math.max(a.x, Math.min(a.x + a.width - WIN_W, tx)), a.y + a.height - WIN_H);
}

function tick() {
  // على راس كل ساعة بيقول الوقت في فقاعة (لو صاحي)
  const hour = new Date().getHours();
  if (hour !== chimedHour) {
    chimedHour = hour;
    if (state !== 'sleep') send({ emote: `🕒 ${hour % 12 || 12}:00` });
  }
  if (win.isDestroyed()) return; // البرنامج بيقفل: الشباك اتقفل قبل ما التايمر يقف
  const now = Date.now();
  const dt = (now - lastTick) / 1000;
  lastTick = now;
  if (now > lifeAt) {
    lifeAt = now + LIFE_EVERY_MS;
    life();
  }
  // وملف بيتسحب من ويندوز، الصفحة مابتوصلهاش حركة الماوس، فمش بتعرف إنه بقى فوق الكاركتر والشباك يفضل بيعدّي الماوس
  // (والملف يترمي على اللي تحته). فبنسألها إحنا كل شوية طول ما الماوس جوه شباكه.
  if (!hovered && now > probeAt) {
    probeAt = now + 100;
    const p = screen.getCursorScreenPoint();
    const b = win.getBounds();
    if (p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height) win.webContents.send('pet:probe', p.x - b.x, p.y - b.y);
  }

  if (state === 'go') {
    const t = Math.min(1, (now - goal.t0) / goal.ms);
    const ease = 1 - (1 - t) ** 2; // بيهدّي وهو بيوصل
    x = goal.x0 + (goal.x1 - goal.x0) * ease;
    y = goal.y0 + (goal.y1 - goal.y0) * ease;
    place();
    if (t === 1) {
      air = y < floorY() - 4;
      if (goal.perch) { // طلع فوق شباك
        perch = goal.perch;
        rest();
      } else {
        wake();
      }
    }
  } else if (state === 'fall') {
    vy += GRAVITY * dt;
    y += vy * dt;
    x += vx * dt;
    if (x < minX() || x > maxX()) { // خبط في حافة الشاشة: يرتد
      x = clampX(x);
      vx = -vx * 0.5;
    }
    if (y >= floorY()) {
      y = floorY();
      air = false;
      const hard = vy > 1200; // وقع من فوق
      afterFall();
      if (hard) send({ act: 'shake', emote: '💫' });
    }
    place();
  } else if (state === 'walk' && !hovered) {
    x += dir * SPEED * dt;
    if ((dir > 0 && x >= targetX) || (dir < 0 && x <= targetX)) {
      x = targetX;
      setState(afterArrive);
    }
    place();
  } else if (state === 'peek') {
    if (now > peekUntil) walkTo(x, 'idle'); // طلّ وخلاص: يرجع جوه الشاشة
  } else if (state === 'sit') {
    // قاعد على مكتبه: حاجة صغيرة كل شوية، وبعد المدة ينام عليه (بالليل أسرع). طول ما فيه فيديو بيتفرج ومابينامش.
    if (!watching && now - wakeAt > (night() ? NAP_AFTER_MS / 3 : NAP_AFTER_MS)) {
      send({ emote: '🥱' });
      setState('sleep');
    } else if (now > idleUntil) {
      const [act, emote] = pick(watching ? WATCH_FIDGETS : DESK_FIDGETS);
      send({ act, emote });
      idleUntil = now + 6000 + Math.random() * 6000;
    }
  } else if (state === 'sleep') {
    // بيلي على الجهاز: بيصحى لوحده بعد شوية (مش بالليل)، وعلى طول لو فيه حاجة يتفرج عليها
    if (present && !night() && (watching || now - sleptAt > napFor)) {
      const [act, emote] = watching ? ['', '🍿'] : bored() ? pick(BORED_FIDGETS) : ['stretch', '🥱'];
      rest();
      send({ act, emote });
    }
  } else if (state === 'idle') {
    if (perch) {
      // واقف فوق شباك: بيتحرك معاه، بيعمل حاجة صغيرة كل شوية، وبعد المدة ينط ينزل
      if (now > perch.until) {
        drop(rest);
      } else if (now > perchAt) {
        perchAt = now + 250;
        ride();
      } else if (now > idleUntil) {
        const [act, emote] = pick(watching ? WATCH_FIDGETS : FIDGETS);
        send({ act, emote });
        idleUntil = now + 4000 + Math.random() * 4000;
      }
    } else if (air) {
      // متساب في الهوا من غير شغل: بعد المدة المختارة ينزل ويرجع مكانه (إلا لو بيلي بيكتب في الشات)
      if (settings.returnAfter && now - lastTouch > settings.returnAfter * 1000 && !chatWin.isFocused()) drop(goHome);
    } else if (!chatOpen() && !listening && now > idleUntil) {
      if (watching) {
        // واقف يتفرج مع بيلي: مابيتمشاش ومابيروحش مكتبه
        const [act, emote] = pick(WATCH_FIDGETS);
        send({ act, emote });
        idleUntil = now + 8000 + Math.random() * 8000;
      } else if (now - wakeAt > SIT_AFTER_MS) {
        // يرجع يقعد على مكتبه، أو (نص المرات، لو فيه مكان) يطلع يقف فوق الشباك اللي قدام بيلي
        if (spot && Math.random() < 0.5 && go(spot.x, spot.y)) {
          goal.perch = { hwnd: spot.hwnd, dx: spot.x - spot.rx, dy: spot.y - spot.ry, until: now + PERCH_MS };
        } else {
          walkTo(homeX(), 'sit');
        }
      } else if (Math.random() < 0.4) {
        const [act, emote] = pick(bored() ? BORED_FIDGETS : FIDGETS);
        send({ act, emote });
        idleUntil = now + 3000 + Math.random() * 3000;
      } else if (Math.random() < PEEK_CHANCE && peekSpot() !== null) {
        // يروح يطل من جنب الشاشة
        targetX = peekSpot();
        afterArrive = 'peek';
        dir = targetX > x ? 1 : -1;
        setState('walk');
      } else {
        walkTo(x + (Math.random() * 1200 - 600), 'idle');
      }
    }
  }
}

// فيه مكان للكاركتر فوق الشباك ده؟ (حافته العليا تحت أعلى الشاشة بطول الكاركتر، وعرضه يكفّيه)
const room = (r) => r.width >= WIN_W && r.y + SEAT - 300 * scale() >= screen.getDisplayMatching(r).workArea.y;

// كل كام ثانية: بيلي موجود ولا لأ، وإيه اللي قدامه (فيديو؟ شباك ينفع يتقف عليه؟)
async function life() {
  const idle = powerMonitor.getSystemIdleTime(); // ثواني من آخر حركة ماوس أو كيبورد
  const was = present;
  present = idle < AWAY_AFTER_S;
  if (!present) {
    if (was) awaySince = Date.now() - idle * 1000;
    watching = false;
    spot = null;
    // بيلي مش على الجهاز: ينام
    if (!job && !air && !chatOpen() && (state === 'idle' || state === 'sit')) walkTo(homeX(), 'sleep');
    return;
  }
  // رجع بعد غياب طويل: يصحى ويسلّم (لو ده أول اليوم، ملخص الصبح هو السلام)
  const back = !was && Date.now() - awaySince >= BACK_AFTER_MS;
  if (idle < 60 && !brief() && back && !job && ['sleep', 'sit', 'idle'].includes(state)) {
    wake();
    send({ act: 'wave', emote: 'حمدالله على السلامة 👋' });
  }
  if (job || listening || chatOpen()) return; // مشغول مع بيلي: مش وقت فرجة ولا طلوع فوق شبابيك
  const t = await desk.call({ op: 'target' }).catch(() => null);
  const r = t && windowRect(t);
  watching = Boolean(t) && VIDEO.test(t.title);
  spot = r && room(r) && screen.getDisplayMatching(r).id === screen.getDisplayMatching(win.getBounds()).id
    ? { hwnd: t.hwnd, x: clampX(Math.max(r.x, r.x + r.width - WIN_W - 150)), y: r.y - WIN_H + SEAT, rx: r.x, ry: r.y }
    : null;
}

// وهو واقف فوق شباك: لو الشباك اتحرك يتحرك معاه، ولو اتقفل أو كبر لحد أعلى الشاشة يقع
async function ride() {
  const mine = perch;
  const t = await desk.call({ op: 'window', hwnd: mine.hwnd }).catch(() => null);
  if (perch !== mine) return; // نزل وإحنا بنسأل
  const r = t && windowRect(t);
  if (!r || !room(r)) {
    send({ emote: '😱' });
    return drop(rest);
  }
  if (r.x + mine.dx === x && r.y + mine.dy === y) return;
  x = r.x + mine.dx;
  y = r.y + mine.dy;
  place();
}

// ---------- الشات ----------

// الشات على شمال الكاركتر. بيبقى على يمينه لو chatRight وفيه مكان، أو لو الشمال مفيهوش مكان.
function positionChat() {
  const a = area();
  const left = x - CHAT_W + 40;
  const right = x + WIN_W - 40;
  const cx = (chatRight && right + CHAT_W <= a.x + a.width) || left < a.x ? right : left;
  const cy = Math.max(a.y, Math.min(a.y + a.height - CHAT_H, y + WIN_H - CHAT_H));
  chatWin.setPosition(Math.round(cx), Math.round(cy));
}

const toChat = (ev) => chatWin.isDestroyed() || chatWin.webContents.send('chat', ev);
const chatConfig = () => toChat({
  type: 'config',
  mode: MODES.find((m) => m[0] === settings.mode)[1],
  cwd: settings.cwd,
  claps: settings.wake === 'clap',
});

// يظهر الشات من غير ما ياخد الكيبورد من البرنامج اللي بيلي شغال عليه
function revealChat() {
  if (chatOpen()) return;
  positionChat();
  chatWin.showInactive();
}

function toggleChat() {
  if (chatOpen()) return chatWin.hide();
  if (state === 'walk' || state === 'sleep' || state === 'peek') wake();
  positionChat();
  chatWin.show();
}

function onBrainEvent(ev) {
  if (ev.type === 'session') sessionId = ev.id;
  if (ev.type === 'text') lastText = ev.text;
  if (ev.type === 'tool' && ev.name !== 'mcp__deskpet__point') {
    doing = DOING[ev.name] || '⚙️ شغال';
    send();
  }
  if (ev.type === 'done') {
    job = null;
    doing = '';
    mood = ev.error ? 'oops' : 'happy';
    moodUntil = Date.now() + MOOD_MS;
    setTimeout(send, MOOD_MS + 50); // التعبير يروح لما وقته يخلص
    for (const member of team) member.child.kill(); // الطلب اتوقف أو خلص: المساعدين مايكمّلوش لوحدهم
    if (spoken && !ev.error) speakOut(lastText); // نطق واحد للرد النهائي (حصة النطق اليومية محدودة)
    for (const answer of [...pending.values()]) answer(false);
    if (state !== 'go') wake(); // لو لسه في مشوار، هيصحى لما يوصل
    send(ev.error ? { act: 'shake', emote: '😵' } : { act: 'jump', emote: '✅' }); // بيفرح لما يخلص وبيزعل لما يفشل
  }
  toChat(ev);
}

function newConversation() {
  sessionId = null;
  toChat({ type: 'reset' });
}

// deskpet-mcp.js (اللي Claude Code بيشغّله) بيبعتلنا هنا كل نداء: طلب إذن (ask) أو أداة من أدوات الشاشة.
function startToolServer() {
  const server = http.createServer((req, res) => {
    if (req.method !== 'POST' || req.headers['x-deskpet'] !== permToken) {
      res.writeHead(403).end();
      return;
    }
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      const { tool, args } = JSON.parse(body);
      const done = (result) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(result));
      if (tool === 'ask') return askPermission(args, res, done);
      if (tool === 'remember' || tool === 'forget') {
        setTimeout(syncMemory, 2000); // اللي اتحفظ أو اتمسح يوصل الجهاز التاني
        return done(memoryTool(tool, args));
      }
      if (['remind', 'watch', 'reminders', 'cancel'].includes(tool)) return done(scheduleTool(tool, args));
      try {
        if (tool === 'layout') done(await layoutTool(args));
        else if (tool === 'meeting') done(say(args.action === 'start' ? startMeeting() : await stopMeeting()));
        else if (tool === 'learn') done(await learnTool(args));
        else if (tool === 'team') done(await teamTool(args));
        else done(await screenTool(tool, args));
      } catch (e) {
        done({ content: [{ type: 'text', text: `ماتنفذش: ${e.message}` }], isError: true });
      }
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

// أداة محتاجة إذن: بنعرض كارت في الشات ونستنى بيلي يدوس اسمح أو ارفض
function askPermission({ tool_name: tool, input }, res, done) {
  const id = ++permSeq;
  const close = () => pending.delete(id) && toChat({ type: 'permission-done', id });
  const was = doing;
  doing = '❓ مستني ردك';
  pending.set(id, (allow) => {
    doing = job ? was : '';
    send();
    close();
    done(say(JSON.stringify(allow ? { behavior: 'allow', updatedInput: input } : { behavior: 'deny', message: 'المستخدم رفض العملية دي' })));
  });
  res.on('close', close); // اللي بيسأل اتقفل قبل ما نرد
  revealChat();
  toChat({ type: 'permission', id, tool, input });
  send({ react: true, emote: '❓' });
}

// ---------- الجهاز، وترتيب الشبابيك ----------
// الجهاز ده المكتب ولا البيت: اللي بيلي اختاره من القايمة، وإلا من اسم الكمبيوتر
const site = () => settings.place || PLACES[os.hostname().toLowerCase()] || '';

const layouts = () => (fs.existsSync(layoutsFile) ? JSON.parse(fs.readFileSync(layoutsFile, 'utf8')) : {});
const BROWSER = /\\(chrome|msedge|brave|firefox|opera|vivaldi)\.exe$/i;
const appName = (w) => path.win32.basename(w.exe).replace(/\.exe$/i, '') || w.aumid;
// نفس البرنامج؟ باسم ملفه مش بمساره كله (برامج بتتحدّث في فولدر جديد كل مرة)
const sameApp = (a, b) => (a.aumid ? a.aumid === b.aumid : path.win32.basename(a.exe).toLowerCase() === path.win32.basename(b.exe).toLowerCase());
// الكلام من غير تشكيل ولا علامات ولا "يا بيلي": عشان اسم الترتيب يتعرف مكتوب أو مسموع
const plain = (text) => text.toLowerCase()
  .replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .replace(/(^| )(يا )?(بيلي|billy)(?= |$)/g, ' ')
  .replace(/ +/g, ' ').trim();

// بيحفظ كل شبابيك البرامج المفتوحة دلوقتي (البرنامج واللي بيتفتح بيه، والمكان والمقاس) باسم
async function saveLayout(name) {
  const open = await desk.call({ op: 'windows', full: true });
  const items = open
    .filter((w) => !w.min && (w.exe || w.aumid) && !/\\ApplicationFrameHost\.exe$/i.test(w.exe)) // تطبيقات المتجر القديمة مابتتفتحش بمسارها
    .map((w) => {
      // المتصفح بيرجع بالصفحة اللي كانت ظاهرة (وبنفس البروفايل)، مش بكل اللي في سطر تشغيله
      const profile = (/--profile-directory=("[^"]*"|\S+)/.exec(w.args) || [''])[0];
      const args = BROWSER.test(w.exe) ? `${profile} ${w.url ? `--new-window "${w.url}"` : ''}`.trim() : w.args;
      return { exe: w.exe, aumid: w.aumid, title: w.title, args, x: w.x, y: w.y, w: w.w, h: w.h, max: w.max };
    });
  if (!items.length) throw new Error('مفيش شبابيك برامج مفتوحة');
  fs.writeFileSync(layoutsFile, JSON.stringify({ ...layouts(), [name]: items }, null, 1));
  return items;
}

// بيفتح اللي مقفول من برامج الترتيب، ويحط كل شباك في مكانه. بيرجّع اللي اتحط واللي ماظهرلوش شباك.
async function openLayout(name) {
  const items = layouts()[name];
  const got = new Map(); // شباك الترتيب ← الشباك المفتوح اللي اتاخدله
  const taken = new Set();
  const put = (item, w) => desk.call({ op: 'place', hwnd: w.hwnd, x: item.x, y: item.y, w: item.w, h: item.h, max: item.max });
  // لكل شباك في الترتيب: شباك مفتوح من نفس البرنامج لسه ماتاخدش (ويُفضّل اللي بنفس العنوان)
  const settle = async () => {
    const open = await desk.call({ op: 'windows' });
    for (const item of items) {
      if (got.has(item)) continue;
      const free = open.filter((w) => !taken.has(w.hwnd) && sameApp(item, w));
      const w = free.find((one) => one.title === item.title) || free[0];
      if (!w) continue;
      taken.add(w.hwnd);
      got.set(item, w);
      await put(item, w);
    }
  };
  await settle();
  for (const item of items) {
    if (!got.has(item)) await desk.call({ op: 'launch', exe: item.exe, aumid: item.aumid, args: item.args }).catch(() => {});
  }
  for (const end = Date.now() + 25000; got.size < items.length && Date.now() < end;) {
    await sleep(700);
    await settle();
  }
  await sleep(1500);
  for (const [item, w] of got) await put(item, w).catch(() => {}); // برامج بترجع لمكانها القديم بعد ما تفتح
  return { placed: items.filter((item) => got.has(item)), failed: items.filter((item) => !got.has(item)) };
}

const layoutReport = (name, { placed, failed }) => {
  const count = placed.length === 1 ? 'شباك واحد في مكانه' : `${placed.length} ${placed.length > 10 || placed.length < 3 ? 'شباك' : 'شبابيك'} في أماكنها`;
  return `${name.includes('صباح') ? 'صباح النور ☀️ ' : ''}${placed.length ? `${count}.` : 'ولا شباك من الترتيب ظهر.'}${failed.length ? ` ماظهرش شباك لـ: ${failed.map(appName).join('، ')}.` : ''}`;
};

// بيلي قال اسم ترتيب محفوظ (أو اختاره من القايمة): بيتفتح على طول من غير المساعد، والرد بيظهر (وبيتقال لو الطلب بالصوت) زي رد المساعد
async function runLayout(name, byVoice) {
  spoken = byVoice;
  lastText = '';
  job = { kill() {} }; // مفيش عملية تتوقف، بس الكاركتر والشات يعرفوا إنه مشغول
  wake();
  let text;
  try {
    text = layoutReport(name, await openLayout(name));
  } catch (e) {
    text = `ماعرفتش أفتح ترتيب «${name}»: ${e.message}`;
  }
  onBrainEvent({ type: 'text', text });
  onBrainEvent({ type: 'done', error: false });
}

// أداة layout للمساعد: حفظ الترتيب الحالي باسم، فتحه، مسحه، أو عرض الأسماء
async function layoutTool({ action, name }) {
  const all = layouts();
  const key = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (action === 'list') return say(Object.keys(all).map((n) => `${n} (${all[n].length})`).join('\n') || 'مفيش ترتيبات محفوظة على الجهاز ده');
  if (!key) return say('لازم اسم للترتيب');
  if (action === 'save') {
    const items = await saveLayout(key);
    const auto = !app.isPackaged || app.getLoginItemSettings(LOGIN).openAtLogin;
    return say(`اتحفظ ترتيب «${key}» (${items.length}):\n${items.map((w) => `- ${appName(w)}: ${w.title}`).join('\n')}\nلما بيلي يقول «${key}» لوحدها هيتفتح في أماكنه على طول.${auto ? '' : '\nوقول لبيلي: البرنامج مش مظبوط يفتح مع الكمبيوتر؛ لو عايزه يفتح لوحده: القايمة ← الإعدادات ← يشتغل مع فتح الويندوز.'}`);
  }
  const found = Object.keys(all).find((n) => plain(n) === plain(key));
  if (!found) return say(`مفيش ترتيب بالاسم ده. الموجود: ${Object.keys(all).join('، ') || 'ولا واحد'}`);
  if (action === 'open') return say(layoutReport(found, await openLayout(found)));
  if (action === 'delete') {
    delete all[found];
    fs.writeFileSync(layoutsFile, JSON.stringify(all, null, 1));
    return say('اتمسح');
  }
  return say('action لازم يكون save أو open أو delete أو list');
}

// ---------- التحكم في الشاشة ----------
// الأدوات اللي Claude Code بيستخدمها عشان يشتغل على الشاشة. الكاركتر بيروح لمكان الشغل الأول.

const VK = {
  ctrl: 0x11, control: 0x11, shift: 0x10, alt: 0x12, win: 0x5b,
  enter: 0x0d, tab: 0x09, esc: 0x1b, escape: 0x1b, space: 0x20, backspace: 0x08, delete: 0x2e, insert: 0x2d,
  home: 0x24, end: 0x23, pageup: 0x21, pagedown: 0x22, left: 0x25, up: 0x26, right: 0x27, down: 0x28,
  volume_mute: 0xad, volume_down: 0xae, volume_up: 0xaf,
  media_next: 0xb0, media_prev: 0xb1, media_stop: 0xb2, media_play_pause: 0xb3,
};
const isMediaKey = (vk) => vk >= 0xad && vk <= 0xb3; // شغالة من أي مكان، مش محتاجة شباك قدام

// "ctrl+shift+t" → أكواد الأزرار بتاعة ويندوز
function keyCodes(keys) {
  return keys.toLowerCase().split('+').map((part) => {
    const name = part.trim();
    if (VK[name]) return VK[name];
    if (/^f([1-9]|1[0-2])$/.test(name)) return 0x6f + Number(name.slice(1));
    if (/^[a-z0-9]$/.test(name)) return name.toUpperCase().charCodeAt(0);
    throw new Error(`زرار مش معروف: ${name}`);
  });
}

let shot = null; // آخر screenshot: مكانه على الشاشة ونسبة تصغيره، عشان نحوّل إحداثيات click و scroll و point
let ring = null; // شباك صغير شفاف فيه دايرة بتنبض حوالين المكان اللي بيشاور عليه (الماوس بيعدّي منه)
let pointing = ''; // اللي بيقوله وهو بيشاور (فاضي = مش بيشاور)
const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });
const say = (text) => ({ content: [{ type: 'text', text }] });
// المساعد بيتكلم بالبكسل الحقيقي، وElectron بمقاس الشاشة بعد التكبير
const windowRect = (t) => screen.screenToDipRect(null, { x: t.x, y: t.y, width: t.w, height: t.h });

// يروح للشباك اللي هيشتغل عليه، إلا لو هو أصلاً عنده
function visit(t) {
  const r = windowRect(t);
  const cx = x + WIN_W / 2;
  if (cx < r.x - WIN_W || cx > r.x + r.width + WIN_W) goToWindow(r);
}

// الكاركتر والشات يستخبوا من أي صورة للشاشة (أو يرجعوا)
function hide(on) {
  win.setContentProtection(on);
  chatWin.setContentProtection(on);
}

// صورة شاشة كاملة بمقاسها الحقيقي
async function grab(display) {
  const b = display.bounds;
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: Math.round(b.width * display.scaleFactor), height: Math.round(b.height * display.scaleFactor) },
  });
  return (sources.find((src) => src.display_id === String(display.id)) || sources[0]).thumbnail;
}

async function screenshot() {
  const t = await desk.call({ op: 'target' });
  visit(t);
  const r = windowRect(t);
  const display = screen.getDisplayMatching(r);
  const b = display.bounds;
  // الجزء الظاهر من الشباك على الشاشة
  const x0 = Math.max(r.x, b.x);
  const y0 = Math.max(r.y, b.y);
  const w = Math.min(r.x + r.width, b.x + b.width) - x0;
  const h = Math.min(r.y + r.height, b.y + b.height) - y0;
  // الكاركتر والشات مايظهروش في الصورة (وهو بيتعلّم هما مستخبيين أصلاً طول الفرجة)
  hide(true);
  const full = await grab(display);
  hide(!!lesson);
  const f = full.getSize().width / b.width;
  const k = Math.min(1, 1568 / Math.max(w, h)); // أطول ضلع 1568 بكسل
  const img = full
    .crop({ x: Math.round((x0 - b.x) * f), y: Math.round((y0 - b.y) * f), width: Math.round(w * f), height: Math.round(h * f) })
    .resize({ width: Math.round(w * k), height: Math.round(h * k) });
  shot = { x: x0, y: y0, k };
  return {
    content: [
      { type: 'image', data: img.toJPEG(85).toString('base64'), mimeType: 'image/jpeg' },
      { type: 'text', text: `الشباك: ${t.title} — الصورة ${Math.round(w * k)}×${Math.round(h * k)} بكسل` },
    ],
  };
}

// بيشاور لبيلي على مكان: يقف جنبه، دايرة حواليه، ويستنى لحد ما بيلي يدوس هناك بنفسه (أو دقيقة، أو الطلب يتوقف)
async function point(a) {
  if (!shot) return say('خد screenshot الأول عشان الإحداثيات.');
  const p = { x: Math.round(shot.x + a.x / shot.k), y: Math.round(shot.y + a.y / shot.k) };
  await sleep(goBeside(p) + 60);
  if (!ring) {
    ring = new BrowserWindow({ width: RING, height: RING, frame: false, transparent: true, resizable: false, hasShadow: false, skipTaskbar: true, focusable: false, alwaysOnTop: true, show: false });
    ring.setIgnoreMouseEvents(true);
    await ring.loadFile(path.join(__dirname, 'renderer', 'ring.html'));
  }
  ring.setBounds({ x: p.x - RING / 2, y: p.y - RING / 2, width: RING, height: RING });
  ring.showInactive();
  pointing = `${chatRight ? '👈' : '👉'} ${a.text}`; // واقف يمين المكان = بيشاور شمال
  send({ react: true });
  const mine = job;
  const until = Date.now() + POINT_WAIT_MS;
  let clicked = false;
  try {
    for (let fresh = true; !clicked && job === mine && Date.now() < until; fresh = false) {
      const at = await desk.call({ op: 'waitclick', ms: 1000, fresh });
      if (!at) continue;
      const d = screen.screenToDipPoint(at);
      clicked = Math.hypot(d.x - p.x, d.y - p.y) <= RING / 2; // دوسة في حتة تانية مابتتحسبش
    }
  } finally {
    ring.hide();
    pointing = '';
    send();
  }
  return say(clicked ? 'بيلي داس على المكان. لو لسه في خطوة خد screenshot وشاور عليها.' : 'عدّت دقيقة وبيلي مادسش على المكان.');
}

async function screenTool(name, a) {
  if (name === 'screenshot') return screenshot();
  if (name === 'point') return point(a);

  if (name === 'click' || name === 'scroll') {
    if (!shot) return say('خد screenshot الأول عشان الإحداثيات.');
    const p = { x: Math.round(shot.x + a.x / shot.k), y: Math.round(shot.y + a.y / shot.k) };
    await sleep(goBeside(p) + 60); // يوصل الأول وبعدين يدوس
    const at = screen.dipToScreenPoint(p);
    if (name === 'click') await desk.call({ op: 'click', x: at.x, y: at.y, right: a.right, double: a.double });
    else await desk.call({ op: 'scroll', x: at.x, y: at.y, amount: a.amount });
    send({ react: true });
    return say('تم. خد screenshot لو محتاج تشوف النتيجة.');
  }

  if (name === 'open') {
    const before = (await desk.call({ op: 'target' })).hwnd;
    await desk.call({ op: 'open', target: a.target, args: a.args });
    let t;
    for (let i = 0; i < 12; i++) { // نستنى الشباك الجديد يظهر (لحد 3 ثواني)
      await sleep(250);
      t = await desk.call({ op: 'target' });
      if (t.hwnd !== before) break;
    }
    // مفيش شباك جديد جه قدام: يا البرنامج كان مفتوح أصلاً، يا ويندوز مارضيش يقدّمه (بيلي شغال على شباك تاني). نجيب شباكه قدام بنفسنا
    if (t.hwnd === before) t = (await desk.call({ op: 'front', app: a.target })) || t;
    visit(t);
    return say(`اتفتح. الشباك اللي قدام دلوقتي: ${t.title}`);
  }

  if (name === 'key' || name === 'type') {
    const vks = name === 'key' ? keyCodes(a.keys) : null;
    if (!vks || !vks.every(isMediaKey)) visit(await desk.call({ op: 'focus' })); // يرجّع الشباك قدام (الشات ممكن يكون واخد الكيبورد)
    await desk.call(vks ? { op: 'keys', vks } : { op: 'type', text: a.text });
    send({ react: true });
    return say('تم.');
  }

  throw new Error(`أداة مش معروفة: ${name}`);
}

// ---------- فريق كاركترات ----------
// المساعد الأساسي بيقسّم شغلانة كبيرة: كل جزء بياخده Claude Code تاني شغال في نفس الوقت، وله كاركتر واقف جنب بيلي لحد ما يخلص.
let helperConfigFile = ''; // زي mcp.json بس للمساعدين: مالهمش من أدواتنا غير طلب الإذن
let team = []; // المساعدين الشغالين دلوقتي: { name, win, child }

async function teamTool({ tasks }) {
  const list = (Array.isArray(tasks) ? tasks : []).filter((t) => t && String(t.task || '').trim()).slice(0, TEAM_MAX);
  if (!list.length) return say('لازم شغلانة واحدة على الأقل للمساعدين');
  if (team.length) return say('المساعدين شغالين أصلاً.');
  const now = new Date();
  const looks = ['mini', 'genie', 'fedora', 'boss', 'casual'].filter((id) => id !== look().replace('3d-', ''));
  const a = area();
  const results = await Promise.all(list.map((t, i) => new Promise((resolve) => {
    const name = String(t.name || `مساعد ${i + 1}`).replace(/\s+/g, ' ').trim().slice(0, 30);
    // واقف على الأرض جنب بيلي: على شماله لو فيه مكان، وإلا على يمينه
    const away = Math.round(WIN_W * 0.85) * (i + 1);
    const hx = x - away >= a.x ? x - away : Math.min(a.x + a.width - WIN_W, x + away);
    const body = new BrowserWindow({ width: WIN_W, height: WIN_H, x: Math.round(hx), y: a.y + a.height - WIN_H, frame: false, transparent: true, resizable: false, hasShadow: false, skipTaskbar: true, focusable: false, alwaysOnTop: true, show: false });
    body.setIgnoreMouseEvents(true);
    // من غير preload الصفحة بتشتغل "معاينة": شكل وحالة من العنوان، وبنغيّرها بـ apply
    const show = (d) => body.isDestroyed() || body.webContents.executeJavaScript(`apply(${JSON.stringify(d)})`).catch(() => {});
    body.loadFile(path.join(__dirname, 'renderer', 'index.html'), { query: { skin: looks[i], state: 'work', scale: String(scale()) } }).then(() => {
      show({ say: name });
      body.showInactive();
    });
    const member = { name, win: body };
    let text = '';
    member.child = brain.ask({
      prompt: String(t.task),
      cwd: settings.cwd,
      mode: settings.mode,
      mcpConfig: helperConfigFile,
      persona: `${HELPER}\n\nالوقت دلوقتي: ${day(now)} ${clock(now)}`,
      onEvent: (ev) => {
        if (ev.type === 'text') text = ev.text;
        if (ev.type !== 'done') return;
        clearTimeout(limit);
        team = team.filter((m) => m !== member);
        toChat({ type: 'note', text: `${ev.error ? '⚠️' : '✅'} المساعد «${name}» ${ev.error ? 'ماكمّلش' : 'خلص'}.` });
        show({ state: 'idle', say: '', emote: ev.error ? '😵' : '✅' });
        setTimeout(() => body.isDestroyed() || body.destroy(), 2500);
        resolve(`«${name}»${ev.error ? ' (ماكمّلش)' : ''}:\n${(text || ev.text || 'مارجّعش حاجة').slice(0, 6000)}`);
      },
    });
    const limit = setTimeout(() => member.child.kill(), TEAM_MS);
    team.push(member);
  })));
  return say(`المساعدين خلصوا:\n\n${results.join('\n\n')}`);
}

// ---------- اتعلّم مني ----------
// بيتفرّج على بيلي وهو بيعمل شغلانة: صورة للشاشة كل شوية، ومع كل دوسة بيحفظ الصورة اللي قبلها ومكان الدوسة (الكيبورد مابيتسجّلش).
// المساعد بيكتب من ده خطوات بالكلام، وهي اللي بتتحفظ وتتنفذ بعدين.
let lesson = null; // الفرجة الشغالة: { steps, frame, timer, until }
const skills = () => (fs.existsSync(skillsFile) ? JSON.parse(fs.readFileSync(skillsFile, 'utf8')) : {});
const picture = (image) => ({ type: 'image', data: image.toString('base64'), mimeType: 'image/jpeg' });

function startLesson() {
  if (lesson) return 'بتفرّج أصلاً.';
  const mine = { steps: [], frame: null, until: Date.now() + LESSON_MS };
  lesson = mine;
  hide(true);
  // آخر شكل للشاشة: الدوسة بتتحفظ بالصورة اللي قبلها، قبل ما اللي داس عليه يتغيّر
  const look = async () => {
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const image = await grab(display);
    if (lesson === mine) mine.frame = { image, display };
  };
  mine.timer = setInterval(() => {
    if (Date.now() > mine.until) return endLesson('عدّى وقت كتير، ف');
    look();
  }, 700);
  look();
  (async () => {
    for (let fresh = true; lesson === mine; fresh = false) {
      const at = await desk.call({ op: 'waitclick', ms: 1000, fresh });
      if (!at || lesson !== mine || !mine.frame) continue;
      const p = screen.screenToDipPoint(at);
      const mineToo = [win, chatWin].some((w) => { const r = w.getBounds(); return w.isVisible() && p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height; });
      if (mineToo) continue; // دوسة على الكاركتر أو الشات مش من الشغلانة
      const { image, display } = mine.frame;
      const b = display.bounds;
      const f = image.getSize().width / b.width;
      const k = Math.min(1, 768 / Math.max(b.width, b.height));
      // حتة مكبّرة حوالين الدوسة: فيها اسم اللي اتداس عليه
      const cx = Math.max(0, Math.min(b.width - 320, p.x - b.x - 160));
      const cy = Math.max(0, Math.min(b.height - 220, p.y - b.y - 110));
      const step = {
        x: Math.round((p.x - b.x) * k),
        y: Math.round((p.y - b.y) * k),
        size: `${Math.round(b.width * k)}×${Math.round(b.height * k)}`,
        full: image.resize({ width: Math.round(b.width * k) }).toJPEG(70),
        near: image.crop({ x: Math.round(cx * f), y: Math.round(cy * f), width: Math.round(320 * f), height: Math.round(220 * f) }).resize({ width: 320 }).toJPEG(80),
      };
      await sleep(250); // الشباك اللي اتداس فيه بقى هو اللي قدام
      step.title = (await desk.call({ op: 'target' })).title;
      if (lesson !== mine) break;
      mine.steps.push(step);
      send({ react: true });
      if (mine.steps.length >= LESSON_STEPS) endLesson(`وصلت ${LESSON_STEPS} دوسة، ف`);
    }
  })().catch((e) => endLesson(`حصلت مشكلة (${e.message})، ف`));
  send({ emote: '👀' });
  return 'بتفرّج دلوقتي على الشاشة وعلى أماكن الدوسات (الكيبورد مابيتسجّلش)، وعلامة "بيتعلّم" ظاهرة على الكاركتر. قول لبيلي يعمل الشغلانة مرة واحدة على مهله، ولما يخلص يقولك "خلاص" واسم ليها.';
}

// وقفت لوحدها (وقت، عدد، مشكلة): اللي اتشاف لسه محفوظ لحد ما المساعد يطلبه بـ stop
let seen = null;
function endLesson(why) {
  if (!lesson) return;
  clearInterval(lesson.timer);
  seen = lesson;
  lesson = null;
  hide(false);
  send();
  if (!why) return;
  revealChat();
  toChat({ type: 'note', text: `⏹️ ${why}وقفت الفرجة. قولّي "خلاص" واسم الشغلانة عشان أحفظ اللي شفته.` });
}

async function learnTool({ action, name, steps }) {
  if (action === 'start') return say(startLesson());
  if (action === 'stop') {
    if (lesson) {
      await sleep(600); // آخر حاجة عملها تبان في الصورة الأخيرة
      endLesson('');
    }
    const last = seen;
    seen = null;
    if (!last) return say('مش بتفرّج على حاجة.');
    if (!last.steps.length) return say('مفيش ولا دوسة اتشافت. قول لبيلي يجرّب تاني بعد ما تبدأ الفرجة.');
    const content = [{ type: 'text', text: `شفت ${last.steps.length} دوسة بالترتيب. لكل واحدة: صورة الشاشة قبلها (ومكان الدوسة فيها)، وبعدها حتة مكبّرة حوالين المكان. اللي اتكتب بالكيبورد مش متسجّل، بس بيبان في صورة الخطوة اللي بعدها.` }];
    last.steps.forEach((step, i) => {
      content.push({ type: 'text', text: `خطوة ${i + 1}: دوسة عند (${step.x}, ${step.y}) في الصورة دي (${step.size})، والشباك اللي بقى قدام بعدها: ${step.title}` }, picture(step.full), picture(step.near));
    });
    if (last.frame) {
      const b = last.frame.display.bounds;
      content.push({ type: 'text', text: 'الشاشة في الآخر:' }, picture(last.frame.image.resize({ width: Math.round(b.width * Math.min(1, 768 / Math.max(b.width, b.height))) }).toJPEG(70)));
    }
    content.push({ type: 'text', text: 'اكتب الشغلانة خطوات مرقمة بأسماء الحاجات (مش بالإحداثيات) واحفظها بـ action=save بالاسم اللي بيلي قاله.' });
    return { content };
  }
  const all = skills();
  const key = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!key) return say('لازم اسم للشغلانة');
  if (action === 'save') {
    if (!String(steps || '').trim()) return say('لازم الخطوات');
    fs.writeFileSync(skillsFile, JSON.stringify({ ...all, [key]: String(steps).trim() }, null, 1));
    return say(`اتحفظت شغلانة «${key}». لما بيلي يطلبها هتتنفذ بخطواتها.`);
  }
  const found = Object.keys(all).find((n) => plain(n) === plain(key));
  if (!found) return say(`مفيش شغلانة بالاسم ده. الموجود: ${Object.keys(all).join('، ') || 'ولا واحدة'}`);
  if (action === 'do') return say(`خطوات «${found}»:\n${all[found]}\n\nنفّذها دلوقتي بأدوات الشاشة: خد screenshot قبل كل دوسة ودوّر على الحاجة باسمها، ولو الشاشة مش زي المتوقع وقّف وقول لبيلي.`);
  delete all[found];
  fs.writeFileSync(skillsFile, JSON.stringify(all, null, 1));
  return say(`اتمسحت شغلانة «${found}».`);
}

// ---------- يحضر الاجتماع ----------
// شباك الشات بيسجّل صوت الجهاز والمايك مع بعض حتت (chat.js)، وكل حتة بتتكتب هنا عن طريق Gemini وتتضاف لملف النص.
let meeting = null; // الاجتماع اللي بيتسجّل: { file, began, written, failed }
let lastMeeting = ''; // اللي يتقال للمساعد عن آخر اجتماع خلص (لو اتقفل من القايمة أو من السكوت)

function startMeeting() {
  if (meeting) return 'الاجتماع بيتسجّل أصلاً.';
  if (!voiceKey()) {
    askForKey();
    return 'محتاج مفتاح الصوت (Gemini) الأول عشان أكتب اللي بيتقال. طلبته من بيلي في الشات.';
  }
  const now = new Date();
  const dir = path.join(app.getPath('documents'), 'DeskPet', 'meetings');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${day(now)} ${pad(now.getHours())}-${pad(now.getMinutes())}.txt`);
  fs.writeFileSync(file, `اجتماع ${day(now)} الساعة ${clock(now)}\n\n`);
  meeting = { file, began: Date.now(), written: Promise.resolve(), failed: 0 };
  toChat({ type: 'meeting', on: true, partMs: MEETING_PART_MS, quietMs: MEETING_QUIET_MS });
  send({ emote: '🔴' });
  return 'بدأت أسجّل الاجتماع، وعلامة "بيسجّل" ظاهرة على الكاركتر. الصوت بيتبعت لـ Gemini عشان يتكتب، فقول لبيلي يعرّف اللي معاه إن في تسجيل.';
}

// حتة صوت من الاجتماع: تتكتب (محاولة تانية لو فشلت) وتتضاف للملف بوقتها. الحتت بتتكتب بالترتيب.
ipcMain.on('meeting:part', (_e, audio, at) => {
  const m = meeting;
  if (!m) return;
  m.written = m.written.then(async () => {
    let text;
    try {
      text = await voice.listen(voiceKey(), Buffer.from(audio));
    } catch {
      await sleep(5000);
      try {
        text = await voice.listen(voiceKey(), Buffer.from(audio));
      } catch (e) {
        m.failed++;
        text = `(حتة ماتكتبتش: ${voiceError(e)})`;
      }
    }
    if (text) fs.appendFileSync(m.file, `[${clock(new Date(at))}] ${text}\n\n`);
  });
});
// التسجيل مابدأش (error)، أو بدأ من المايك بس عشان صوت الجهاز مش متاح: بيلي يعرف
ipcMain.on('meeting:problem', (_e, error) => {
  if (!meeting) return;
  if (error) {
    meeting = null;
    send();
  }
  revealChat();
  toChat({ type: 'note', text: error ? `ماقدرتش أسجّل الاجتماع: ${error}` : '🔴 بسجّل الاجتماع من المايك بس: صوت الجهاز مش متاح، فاللي بيتكلم في السماعة مش هيتسجّل غير لو صوته واصل للمايك.' });
});

// بيقفل التسجيل ويستنى آخر حتة تتكتب. بيرجّع اللي يتقال للمساعد عشان يلخّص.
async function endMeeting() {
  const m = meeting;
  // شباك الشات بيبعت آخر حتة وبعدين يقول خلصت (ولو مارديش مانفضلش مستنيين)
  await Promise.race([sleep(15000), new Promise((done) => {
    ipcMain.once('meeting:ended', done);
    toChat({ type: 'meeting', on: false });
  })]);
  await m.written;
  meeting = null;
  send();
  const minutes = Math.max(1, Math.round((Date.now() - m.began) / 60000));
  lastMeeting = `الاجتماع خلص (${minutes} دقيقة)${m.failed ? `، و${m.failed} حتة منه ماتكتبتش` : ''}. النص كله في الملف ده:\n${m.file}\nاقراه واكتب لبيلي: ملخص في كام سطر، القرارات، والمطلوب من كل واحد باسمه. وبعدين احفظ نفس الكلام في ملف جنبه بنفس الاسم وآخره " - ملخص.md".`;
  return lastMeeting;
}

function meetingFromMenu() {
  const text = startMeeting();
  revealChat();
  toChat({ type: 'note', text: meeting ? '🔴 بدأت أسجّل الاجتماع. عرّف اللي معاك إن في تسجيل، وقولّي "الاجتماع خلص" لما يخلص.' : text });
}

async function stopMeeting() {
  if (meeting) return endMeeting();
  const last = lastMeeting;
  lastMeeting = '';
  return last || 'مفيش اجتماع بيتسجّل.';
}

// من القايمة، أو بعد سكوت طويل: يقفل التسجيل ويطلب الملخص من المساعد لوحده (لو مشغول، الملخص يستنى لما بيلي يطلبه)
async function finishMeeting(why) {
  if (!meeting) return;
  const brief = await endMeeting();
  revealChat();
  toChat({ type: 'note', text: `⏹️ ${why}قفلت تسجيل الاجتماع${job ? '. قولّي "لخّص الاجتماع" لما أخلص اللي في إيدي' : '، وهلخّصه دلوقتي'}.` });
  if (job) return;
  lastMeeting = '';
  ask(brief, false, true);
}
ipcMain.on('meeting:quiet', () => job || finishMeeting('بقالي كتير مش سامع حاجة، ف'));

// ---------- الصوت ----------

const voiceKey = () => (fs.existsSync(voiceKeyFile) ? safeStorage.decryptString(fs.readFileSync(voiceKeyFile)) : '');

function askForKey() {
  if (!chatOpen()) toggleChat();
  toChat({ type: 'key' });
}

// من زرار المايك أو الاختصار أو القايمة: يبدأ يسمع أو يوقف. من غير مفتاح بيطلبه الأول.
// "بص على اللي قدامي": الطلب الجاي (بالصوت، أو بالكتابة لو مفيش مفتاح صوت) بيتبعت ومعاه إن المساعد يبص على الشاشة الأول
function lookAndListen() {
  lookUntil = Date.now() + 60000;
  send({ emote: '👀' });
  if (voiceKey()) return toChat({ type: 'listen' });
  revealChat();
  toChat({ type: 'note', text: 'اكتب سؤالك عن اللي قدامك على الشاشة' });
}

// الكاركتر يروح الشاشة اللي بعدها (لو فيه أكتر من شاشة) ويقف تحت على يمينها
function nextScreen() {
  const all = screen.getAllDisplays();
  const here = screen.getDisplayMatching(win.getBounds()).id;
  const a = all[(all.findIndex((d) => d.id === here) + 1) % all.length].workArea;
  go(a.x + a.width - WIN_W - 24, a.y + a.height - WIN_H);
}

// ---- التحديث: الريبو خاص، فبنسأل ونحمّل عن طريق gh المتسجّل على الجهاز (لو مش موجود مفيش تحديث تلقائي) ----
// input (لو موجود) بيتبعت لـ gh على stdin: جسم الطلب لما يبقى أطول من اللي سطر الأوامر يشيله
const gh = (args, input) => new Promise((resolve) => {
  const child = execFile('gh', args, { windowsHide: true, timeout: 900000 }, (error, stdout) => resolve(error ? null : stdout));
  if (input === undefined || !child.stdin) return;
  child.stdin.on('error', () => {}); // gh مش موجود: الفشل بيتبلّغ من فوق
  child.stdin.end(input);
});
// atStart = الفحص اللي بعد الفتح على طول: لو فيه إصدار جديد بيتسطب لوحده (بيلي لسه مابدأش شغل). الفحص الدوري بيقول ويستنى.
// asked = بيلي طلبه من القايمة: بيقوله النتيجة في الشات (حتى لو ده آخر إصدار)، ولو فيه جديد بيتسطب أول ما ينزل
let checking = false;
async function checkUpdate(atStart, asked) {
  const tell = (text) => {
    if (!asked) return;
    revealChat();
    toChat({ type: 'note', text });
  };
  if (checking) return tell('لسه بتأكد من التحديث، ثواني…');
  checking = true;
  try {
    await findUpdate(atStart, asked, tell);
  } finally {
    checking = false;
  }
}
async function findUpdate(atStart, asked, tell) {
  if (atStart === true) {
    // ملفات تثبيت نزلناها قبل كده (135 ميجا الواحد): اللي إصداره مش أحدث من الشغال مالوش لازمة
    for (const name of fs.readdirSync(app.getPath('temp'))) {
      const old = /^deskpet-(\d[\d.]*)$/.exec(name);
      if (!old || old[1].localeCompare(app.getVersion(), undefined, { numeric: true }) > 0) continue;
      try { fs.rmSync(path.join(app.getPath('temp'), name), { recursive: true }); } catch (e) { /* لسه ملف التثبيت شغال: المرة الجاية */ }
    }
  }
  const out = await gh(['release', 'view', '-R', REPO, '--json', 'tagName']);
  const version = out && JSON.parse(out).tagName.replace(/^v/, '');
  if (!version) return tell('ماقدرتش أوصل لـGitHub: اتأكد من النت، ومن إن gh متسجّل على الجهاز.');
  if (version.localeCompare(app.getVersion(), undefined, { numeric: true }) <= 0) return tell(`✅ ده آخر إصدار (${app.getVersion()}).`);
  if (!update || update.version !== version) {
    tell(`⬇️ فيه إصدار جديد ${version} (عندك ${app.getVersion()}). بنزّله، وهيتسطب لوحده أول ما يخلص.`);
    const dir = path.join(app.getPath('temp'), `deskpet-${version}`);
    if ((await gh(['release', 'download', `v${version}`, '-R', REPO, '-p', '*.exe', '-D', dir, '--clobber'])) === null) return tell('التنزيل ماكملش. جرّب تاني كمان شوية.');
    update = { version, file: path.join(dir, fs.readdirSync(dir).find((name) => name.endsWith('.exe'))) };
  } else if (!asked) {
    return; // نزل قبل كده وبيلي عارف
  }
  if ((atStart === true || asked) && !job && !listening) return installUpdate();
  revealChat();
  toChat({ type: 'note', text: `⬆️ إصدار جديد ${version} نزل وجاهز. سطّبه من القايمة ← حدّث للإصدار ${version}` });
}
// بيشغّل ملف التثبيت من غير أسئلة، وهو بيقفل البرنامج ويفتح الإصدار الجديد
function installUpdate() {
  spawn(update.file, ['/S', '--force-run'], { detached: true, stdio: 'ignore' }).unref();
  app.quit();
}

function toggleListen() {
  if (voiceKey()) toChat({ type: 'listen' });
  else askForKey();
}

// 429 = الحصة اليومية أو حد الدقيقة خلص
const voiceError = (e) => `${e.message}${e.message.startsWith('429') ? ' (حصة Gemini خلصت دلوقتي)' : ''}`;

// كل حتة صوت بتتبعت للشات أول ما توصل، فالكلام يبدأ وهو لسه بيتولّد
function playChunk(pcm) {
  quietUntil = Math.max(quietUntil, Date.now()) + pcm.length / 48; // 48 بايت = ملّي ثانية صوت
  toChat({ type: 'speak', audio: pcm });
}

// سمع النداء (كلمة أو تسقيفتين): يبدأ يسجّل الطلب، إلا لو مشغول أو هو نفسه اللي بيتكلم
function called() {
  if (job || listening || Date.now() < quietUntil + 500) return;
  quietUntil = Date.now() + 1000; // لو كرر النداء ورا بعض مايبدأش يسمع مرتين
  send({ react: true });
  toggleListen();
}

// بيشغّل (أو يقفل) السمع لكلمة النداء حسب الإعداد. الصوت بيتحلل على الجهاز، ومفيش حاجة بتتبعت بره قبل النداء.
function startWake(tries = 0) {
  if (waker) waker.kill();
  waker = null;
  if (!settings.wake || settings.wake === 'clap') return; // التسقيف بيسمعه شباك الشات (chatConfig بيبلّغه)
  const script = path.join(__dirname, 'wake.ps1');
  const child = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Phrase', settings.wake], { windowsHide: true });
  waker = child;
  const started = Date.now();
  let problem = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk) => { problem += chunk; });
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    if (line.startsWith('WAKE')) called();
  });
  child.on('close', () => {
    if (waker !== child || quitting) return; // اتقفل أو اتبدّل بقصد
    waker = null;
    // وقف لوحده (ويندوز بيقطع المايك لحظة لما برنامج صوت تاني يشتغل): يرجع يسمع بعد 5 ثواني.
    // لو وقع 3 مرات ورا بعض من غير ما يكمّل دقيقة (مثلاً مفيش مايك) يقول لبيلي ويقف.
    const failed = Date.now() - started > 60000 ? 0 : tries + 1;
    if (failed < 3) {
      setTimeout(() => { if (!waker && !quitting) startWake(failed); }, 5000);
      return;
    }
    revealChat();
    toChat({ type: 'note', text: `كلمة النداء وقفت: ${problem.trim().split('\n')[0]}` });
  });
}

// ينطق رد المساعد من غير علامات الماركداون والكود
async function speakOut(text) {
  const clean = text.replace(/```[\s\S]*?```/g, ' ').replace(/[`*_#]/g, '').trim().slice(0, 600);
  if (!clean) return;
  try {
    await voice.speak(voiceKey(), settings.voice, clean, playChunk);
  } catch (e) {
    toChat({ type: 'note', text: `الصوت: ${voiceError(e)}` });
  }
}

// اختبار المفتاح المتخزن على الخدمة الحقيقية، خطوة خطوة، والنتيجة بتتكتب في الشات:
// المفتاح نفسه، وبعدين النطق (جملة بتتسمع)، وبعدين السمع على نفس الجملة اللي اتنطقت.
async function testVoice() {
  const key = voiceKey();
  if (!key) return askForKey();
  if (!chatOpen()) toggleChat();
  const line = (text) => toChat({ type: 'text', text });
  line('**اختبار الصوت**');
  try {
    await voice.check(key);
    line('✓ المفتاح شغال');
  } catch (e) {
    return line(`✗ المفتاح: ${e.message}`);
  }
  let sample;
  try {
    sample = await voice.speak(key, settings.voice, 'أهلاً يا بيلي، الصوت شغال.', playChunk);
    line(`✓ النطق شغال (صوت ${settings.voice})، المفروض تكون سمعت الجملة`);
  } catch (e) {
    return line(`✗ النطق: ${voiceError(e)}\nالسمع ماتجربش هنا، جرّبه من زرار المايك.`);
  }
  try {
    line(`✓ السمع شغال، فهم: "${await voice.listen(key, voice.wav(sample), 'audio/wav')}"`);
  } catch (e) {
    line(`✗ السمع: ${voiceError(e)}`);
  }
}

// ---------- القايمة ----------

function setting(key, options, then) {
  return options.map(([value, label]) => ({
    label,
    type: 'radio',
    checked: settings[key] === value,
    click: () => {
      settings[key] = value;
      saveSettings();
      send();
      chatConfig();
      if (then) then();
    },
  }));
}

function pickMode(value) {
  if (value === 'bypassPermissions') {
    const ok = dialog.showMessageBoxSync({
      type: 'warning',
      buttons: ['إلغاء', 'موافق'],
      defaultId: 0,
      cancelId: 0,
      message: 'كل الصلاحيات من غير ما يسأل؟',
      detail: 'هيقدر يعدّل ويمسح ملفات، ويشغّل أي أمر، ويتحكم في الماوس والكيبورد من غير ما يستأذنك.',
    });
    if (ok !== 1) return;
  }
  settings.mode = value;
  saveSettings();
  chatConfig();
}

async function pickFolder() {
  const picked = await dialog.showOpenDialog({ defaultPath: settings.cwd, properties: ['openDirectory'] });
  if (picked.canceled) return;
  settings.cwd = picked.filePaths[0];
  saveSettings();
  chatConfig();
  newConversation(); // المحادثة مربوطة بالفولدر اللي بدأت فيه
}

// التعليمات: بتتكتب في الشات
const HELP = `**إزاي تستخدم بيلي**
• كليك على الكاركتر: يفتح الشات أو يقفله. اكتب طلبك ودوس Enter.
• اسحبه بالماوس لأي مكان على الشاشة.
• الشكل: من القايمة ← الكاركتر تختار شكل ثابت، أو «تلقائي»: بدلة في المكتب، لبس البيت في البيت، وبيجامة بعد نص الليل. وهو شغال مكتوب فوق راسه بيعمل إيه.
• كليك يمين عليه، أو كليك على أيقونته جنب الساعة: القايمة (الصلاحيات، الصوت، الشكل، الحجم، خروج).
• بالصوت: ${HOTKEY.replace('Control', 'Ctrl')} أو زرار المايك في الشات. ولو النداء شغال (القايمة ← الصوت ← النداء) سقّف مرتين أو قول الكلمة، استنى النغمة الطالعة، وبعدين قول طلبك.
• اللي قدامك: دوس ${LOOK_HOTKEY.replace('Control', 'Ctrl')} واسأله عن أي حاجة ظاهرة على الشاشة ("إيه ده؟"، "لخّصلي ده").
• الشغل الكبير: لما الشغلانة فيها أجزاء منفصلة (بحث عن كذا مورد، تلخيص كذا ملف) بيطلّع معاه مساعد أو اتنين على الشاشة، كل واحد ياخد جزء، وبيجمع النتيجة في الآخر.
• اتعلّم مني: قوله "اتعلّم مني" واعمل الشغلانة قدامه مرة، وبعدين قوله "خلاص، سمّيها كذا". بعد كده "اعمل كذا" وهو يكررها. بيتفرّج على الشاشة وأماكن الدوسات بس، مش على اللي بتكتبه.
• الاجتماعات: قوله "احضر الاجتماع" (أو من القايمة) وهو يسجّل ويكتب اللي بيتقال، ولما تقوله "الاجتماع خلص" يديك ملخص والمطلوب من كل واحد. طول التسجيل علامة "بيسجّل" ظاهرة عليه.
• علّمني: اسأله "فين كذا؟" أو "أعمل كذا إزاي؟" وهو يروح يشاورلك على المكان خطوة خطوة، وإنت اللي تدوس.
• اختصارات: قوله "لما أقول صباح الخير افتح كذا وكذا" وهو يحفظها، وبعدها الكلمة لوحدها تكفي.
• ملفات: اسحب ملف أو فولدر وارميه عليه (أو على الشات) وقوله عايز إيه.
• ترتيب الشبابيك: افتح برامجك ورتبها وقوله "احفظ الترتيب ده لصباح الخير". بعدها "صباح الخير" لوحدها تفتحهم في أماكنهم (وموجودين في القايمة).
• ملخص الصبح: مرة في اليوم بيقولك التنبيهات الشغالة وآخر حاجة كنت بتطلبها. بيتقفل من القايمة ← الإعدادات، وآخر طلباتك محفوظة في history.txt جنب ملف الذاكرة.
• الصلاحيات: من القايمة ← الإعدادات تختار يسألك قبل ما ينفّذ ولا ينفّذ لوحده.
• التنبيهات: قوله "فكرني بعد ساعة" أو "قولّي لما التحميل يخلص". الشغال منها تشوفه وتلغيه من القايمة ← التنبيهات والمتابعة.
• الذاكرة: بيحفظ لوحده اللي يهمه عنك وعن طريقتك. قوله "افتكر إن…" أو "انسى…"، واللي حافظه تشوفه وتعدّله من القايمة ← الذاكرة. الذاكرة (ومعاها الاختصارات) مشتركة بين أجهزتك عن طريق ريبو خاص على حسابك في GitHub.
• التحديث: لو فيه إصدار جديد وقت الفتح بيتسطب لوحده، ولو لقاه وإنت شغال بيقولك وتسطّبه من القايمة. وفي أي وقت: القايمة ← اتأكد من التحديث، يقولك ده آخر إصدار ولا لأ ويحدّث من GitHub.
• البرنامج شغال في الخلفية طول الوقت، وبيتقفل من القايمة ← خروج.`;

function showHelp() {
  revealChat();
  toChat({ type: 'text', text: HELP });
}

function showAbout() {
  dialog.showMessageBox({ type: 'info', title: 'About', message: 'DeskPet', detail: 'By Nabil Septan', icon: path.join(__dirname, 'assets', 'icon@3x.png') });
}

// القايمة واحدة للكاركتر (كليك يمين) وللأيقونة اللي جنب الساعة
function menuTemplate() {
  const skinItems = (prefix, looks = LOOKS) => looks.map(([id, label]) => ({
    label,
    type: 'checkbox',
    checked: settings.skin === prefix + id,
    click: () => {
      settings.skin = prefix + id;
      saveSettings();
      send();
    },
  }));
  const stroll = () => { wake(); idleUntil = 0; };
  const nap = () => walkTo(homeX(), 'sleep');
  // الترتيب: اللي بيتعمل كل يوم فوق، بعده حاجات بيلي المحفوظة، بعده الإعدادات في 3 مجموعات، وآخر حاجة البرنامج نفسه
  return [
    ...(update ? [{ label: `حدّث للإصدار ${update.version}`, click: installUpdate }, { type: 'separator' }] : []),
    { label: chatOpen() ? 'اقفل الشات' : 'افتح الشات', click: toggleChat },
    { label: `كلّمني بالصوت (${HOTKEY.replace('Control', 'Ctrl')})`, click: toggleListen },
    { label: `بص على اللي قدامي (${LOOK_HOTKEY.replace('Control', 'Ctrl')})`, click: lookAndListen },
    meeting
      ? { label: `خلّص الاجتماع (بيسجّل من ${Math.round((Date.now() - meeting.began) / 60000)} د)`, click: () => finishMeeting('') }
      : { label: 'احضر الاجتماع', click: meetingFromMenu },
    { type: 'separator' },
    { label: 'اللي اتعلّمه', submenu: Object.keys(skills()).length ? Object.keys(skills()).map((label) => ({ label, click: () => ask(`اعمل ${label}`, false) })) : [{ label: 'قوله "اتعلّم مني" واعمل الشغلانة قدامه مرة', enabled: false }] },
    { label: 'ترتيب الشبابيك', submenu: Object.keys(layouts()).length ? Object.keys(layouts()).map((label) => ({ label, click: () => job || runLayout(label, false) })) : [{ label: 'رتب برامجك وقوله "احفظ الترتيب ده لصباح الخير"', enabled: false }] },
    {
      label: 'التنبيهات والمتابعة',
      submenu: schedule && schedule.list().length
        ? [{ label: 'دوس على واحد عشان تلغيه', enabled: false }, ...schedule.list().map((t) => ({
          label: taskLabel(t),
          click: () => {
            schedule.cancel(t.id);
            toChat({ type: 'note', text: `اتلغى: ${t.text}` });
          },
        }))]
        : [{ label: 'مفيش حاجة شغالة', enabled: false }],
    },
    { label: 'الذاكرة…', click: () => shell.openPath(memoryFile) },
    { type: 'separator' },
    {
      label: 'الكاركتر',
      submenu: [
        { label: 'تلقائي (حسب المكان والوقت)', type: 'checkbox', checked: settings.skin === 'auto', click: () => { settings.skin = 'auto'; saveSettings(); send(); } },
        { label: 'شكل كرتون', submenu: skinItems('') },
        { label: 'شكل 3D', submenu: skinItems('3d-', [...LOOKS, ...ONLY_3D]) },
        { label: 'الحجم', submenu: setting('size', SIZES) },
        { type: 'separator' },
        { label: 'اتمشى', click: () => (air ? drop(stroll) : stroll()) },
        { label: 'نام', click: () => (air ? drop(nap) : nap()) },
        ...(screen.getAllDisplays().length > 1 ? [{ label: 'روح الشاشة التانية', click: nextScreen }] : []),
        { type: 'separator' },
        { label: 'يرجع الأرض بعد', submenu: setting('returnAfter', RETURNS) },
      ],
    },
    {
      label: 'الصوت',
      submenu: [
        { label: 'النداء', submenu: setting('wake', WAKES, startWake) },
        { type: 'separator' },
        { label: 'صوت مصري (اللهجة ثابتة)', submenu: setting('voice', voice.EGYPTIAN) },
        { label: 'صوت عام (اللهجة بتتغير)', submenu: setting('voice', voice.VOICES.map((name) => [name, name])) },
        { type: 'separator' },
        { label: 'مفتاح Gemini…', click: askForKey },
        { label: 'اختبر المفتاح', click: testVoice },
      ],
    },
    {
      label: 'الإعدادات',
      submenu: [
        {
          label: 'الصلاحيات',
          submenu: MODES.map(([value, label]) => ({
            label,
            type: 'radio',
            checked: settings.mode === value,
            click: () => pickMode(value),
          })),
        },
        { label: 'فولدر الشغل…', click: pickFolder },
        { label: 'الجهاز ده', submenu: ['المكتب', 'البيت'].map((label) => ({ label, type: 'radio', checked: site() === label, click: () => { settings.place = label; saveSettings(); send(); } })) }, // send: الشكل التلقائي بيتغير مع المكان
        { type: 'separator' },
        { label: 'يشتغل مع فتح الويندوز', type: 'checkbox', checked: app.getLoginItemSettings(LOGIN).openAtLogin, click: (item) => app.setLoginItemSettings({ ...LOGIN, openAtLogin: item.checked }) },
        { label: 'ملخص الصبح', type: 'checkbox', checked: settings.brief !== false, click: (item) => { settings.brief = item.checked; saveSettings(); } },
      ],
    },
    { type: 'separator' },
    { label: `اتأكد من التحديث (عندك ${app.getVersion()})`, click: () => checkUpdate(false, true) },
    { label: 'التعليمات', click: showHelp },
    { label: 'About', click: showAbout },
    { type: 'separator' },
    { label: 'خروج', click: () => app.quit() },
  ];
}

function showMenu() {
  Menu.buildFromTemplate(menuTemplate()).popup({ window: win });
}

// ---------- الشبابيك ----------

function createWindows() {
  x = clampX(homeX() - 300);
  y = floorY();
  win = new BrowserWindow({
    width: WIN_W,
    height: WIN_H,
    x: Math.round(x),
    y: Math.round(y),
    frame: false,
    transparent: true,
    resizable: false,
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  // الشباك شفاف للماوس، والكاركتر نفسه بس اللي بيستقبل الكليك (pet.js بيبلّغنا)
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.showInactive());
  win.on('closed', () => app.quit());

  chatWin = new BrowserWindow({
    width: CHAT_W,
    height: CHAT_H,
    frame: false,
    transparent: true,
    resizable: false,
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    // الشات بيسجّل من المايك وبينطق الرد حتى وهو مخفي
    webPreferences: { preload: path.join(__dirname, 'preload-chat.js'), backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' },
  });
  chatWin.loadFile(path.join(__dirname, 'renderer', 'chat.html'));
  // Alt+F4 على الشات يخبّيه بس (الشباك بيتقفل بجد مع البرنامج)
  chatWin.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    chatWin.hide();
  });
  // طول ما بيلي بيكتب في الشات الكاركتر مستنيه، وعدّاد الرجوع بيبدأ لما يسيب الشات
  chatWin.on('blur', () => { lastTouch = Date.now(); });
}

ipcMain.on('pet:ready', () => {
  setState('idle');
  timer = setInterval(tick, 16);
});
ipcMain.on('pet:ignore', (_e, ignore) => {
  hovered = !ignore;
  win.setIgnoreMouseEvents(ignore, { forward: true });
});
ipcMain.on('pet:click', () => {
  const asleep = state === 'sleep';
  toggleChat();
  if (asleep) send({ act: 'stretch', emote: '🥱' }); // اتصحّى من النوم
});
ipcMain.on('pet:menu', showMenu);
// الماوس قرب منه بعد غياب (near) أو طبطب عليه (pet)
ipcMain.on('pet:poke', (_e, kind) => {
  const now = Date.now();
  if (now - pokedAt < 5000 || ['held', 'fall', 'go'].includes(state)) return;
  pokedAt = now;
  if (kind === 'pet') {
    const missed = bored(); // كان زهقان وبيلي أخيراً افتكره
    if (state === 'sleep' || state === 'sit') wake();
    lastTouch = now;
    send({ act: 'jump', emote: missed ? 'أخيراً! ❤️' : '❤️' });
  } else if (state !== 'sleep' && state !== 'sit') { // لو نايم أو قاعد بيشتغل مايقومش عشان الماوس عدّى جنبه
    const today = new Date().toDateString();
    send({ act: 'wave', emote: greeted === today ? '👋' : greeting() }); // أول مرة في اليوم بيسلّم
    greeted = today;
  }
});
// ملفات اترمت على الكاركتر أو على الشات: بتروح مع الطلب الجاي
ipcMain.on('pet:drop', (_e, paths) => {
  if (!paths.length) return;
  dropped = { paths: paths.slice(0, 20), until: Date.now() + DROP_KEEP_MS };
  lastTouch = Date.now();
  send({ act: 'jump', emote: '📎' });
  revealChat();
  toChat({ type: 'note', text: `📎 ${dropped.paths.map((file) => path.basename(file)).join('، ')}\nقولّي أو اكتبلي عايز أعمل ${dropped.paths.length > 1 ? 'بيهم' : 'بيه'} إيه` });
});
ipcMain.on('pet:drag-start', () => {
  chatRight = false;
  dragFrom = { x, y };
  fling = { x, y, at: Date.now(), vx: 0, vy: 0 };
  setState('held');
  send({ emote: '😮' });
});
ipcMain.on('pet:drag-move', (_e, dx, dy) => {
  x = dragFrom.x + dx;
  y = dragFrom.y + dy;
  const now = Date.now();
  if (now - fling.at > 20) fling = { x, y, at: now, vx: ((x - fling.x) / (now - fling.at)) * 1000, vy: ((y - fling.y) / (now - fling.at)) * 1000 };
  place();
});
ipcMain.on('pet:drag-end', () => {
  // اتساب والإيد لسه بتتحرك بسرعة = رمية: يطير بسرعتها، يرتد من حواف الشاشة، ويقع
  if (Date.now() - fling.at < 80 && Math.hypot(fling.vx, fling.vy) > 900) {
    const cap = (v) => Math.max(-3000, Math.min(3000, v));
    drop(wake);
    vx = cap(fling.vx);
    vy = cap(fling.vy);
    send({ emote: '😱' });
    return;
  }
  x = clampX(x); // مايتسابش بره الشاشة
  air = y < floorY() - 4;
  if (!air) y = floorY(); // اتساب عند الأرض أو تحتها: يقف عليها
  place();
  wake();
});
// ملف المجسم بيتقري هنا ويتبعت للصفحة (الصفحة مش بتقدر تفتح ملفات من الجهاز بنفسها)
ipcMain.handle('pet:model', (_e, id) => {
  if (![...LOOKS, ...ONLY_3D].some(([look]) => `3d-${look}` === id)) throw new Error(`unknown model: ${id}`);
  return fs.promises.readFile(path.join(__dirname, 'assets', `${id}.glb`));
});

ipcMain.on('chat:ready', () => {
  chatConfig();
  // التنبيهات بتبدأ لما الشات يجهز، عشان اللي فات وقته والبرنامج مقفول يظهر فيه
  if (!schedule) schedule = tasks.start(path.join(app.getPath('userData'), 'tasks.json'), alertBilly);
});
ipcMain.on('chat:close', () => chatWin.hide());
ipcMain.on('chat:new', newConversation);
ipcMain.on('chat:stop', () => job && job.kill());
ipcMain.on('chat:permission', (_e, id, allow) => {
  lastTouch = Date.now();
  const answer = pending.get(id);
  if (answer) answer(allow);
});
// الذاكرة: ملاحظات قصيرة عن بيلي وطريقته (سطر بيبدأ بـ "- " لكل ملاحظة). المساعد بيكتبها بأداتي remember و forget،
// وبتتحط قدامه في كل طلب. الحد (60 ملاحظة × 200 حرف) عشان التعليمات بتتبعت كـargument وويندوز له حد لطول سطر الأمر.
const NOTES_MAX = 60;
const memoryLines = () => (fs.existsSync(memoryFile) ? fs.readFileSync(memoryFile, 'utf8').split(/\r?\n/) : []); // بيلي ممكن يمسح الملف نفسه
const notes = () => memoryLines().filter((line) => line.startsWith('- ')).slice(-NOTES_MAX).map((line) => line.slice(0, 202));

function memoryTool(name, { note }) {
  const text = String(note).replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!text) return say('الملاحظة فاضية');
  const lines = memoryLines();
  if (name === 'forget') {
    const kept = lines.filter((line) => !(line.startsWith('- ') && line.includes(text)));
    fs.writeFileSync(memoryFile, kept.join('\n'));
    return say(`اتمسح ${lines.length - kept.length} ملاحظة`);
  }
  if (lines.includes(`- ${text}`)) return say('محفوظة قبل كده');
  if (notes().length >= NOTES_MAX) return say(`الذاكرة مليانة (${NOTES_MAX} ملاحظة): ادمج أو امسح ملاحظات قديمة بـ forget الأول`);
  fs.writeFileSync(memoryFile, `${lines.join('\n').trimEnd()}\n- ${text}\n`);
  return say('اتحفظت');
}

// ---------- مزامنة الذاكرة بين أجهزة بيلي ----------
// الملاحظات (ومعاها الاختصارات) بتتحفظ في ريبو خاص على حساب بيلي عن طريق gh، وكل جهاز بيدمج اللي عنده مع اللي هناك.
// الدمج من غير ما حاجة تضيع: اللي على الريبو، ناقص اللي اتمسح هنا من آخر مزامنة (base)، زائد اللي اتضاف هنا.
const mergeNotes = (base, local, remote) => [
  ...remote.filter((line) => local.includes(line) || !base.includes(line)),
  ...local.filter((line) => !base.includes(line) && !remote.includes(line)),
];
const isNote = (line) => line.startsWith('- ');
let syncing = false;
async function syncMemory() {
  if (syncing) return;
  syncing = true;
  try {
    const api = `repos/${SYNC_REPO}/contents/memory.txt`;
    const listing = await gh(['api', `repos/${SYNC_REPO}/contents`]);
    if (!listing) return; // مفيش gh أو نت أو الريبو مش موجود
    // الملف مش موجود هناك (أول مزامنة) غير إن الطلب فشل: الفشل مايتحسبش "الذاكرة اتمسحت"
    let file = {};
    if (JSON.parse(listing).some((entry) => entry.name === 'memory.txt')) {
      const got = await gh(['api', api]);
      if (!got) return;
      file = JSON.parse(got);
    }
    const remote = file.content ? Buffer.from(file.content, 'base64').toString('utf8').split('\n').filter(isNote) : [];
    const baseFile = `${memoryFile}.synced`;
    const base = fs.existsSync(baseFile) ? fs.readFileSync(baseFile, 'utf8').split('\n') : [];
    const before = fs.existsSync(memoryFile) ? fs.readFileSync(memoryFile, 'utf8') : '';
    const lines = before.split(/\r?\n/);
    const merged = mergeNotes(base, lines.filter(isNote), remote);
    if (merged.join('\n') !== remote.join('\n')) {
      const body = JSON.stringify({ message: `memory from ${os.hostname()}`, content: Buffer.from(`${merged.join('\n')}\n`).toString('base64'), sha: file.sha });
      if (!(await gh(['api', '-X', 'PUT', api, '--input', '-'], body))) return; // الجهاز التاني سبق أو النت وقع: المرة الجاية
    }
    if ((fs.existsSync(memoryFile) ? fs.readFileSync(memoryFile, 'utf8') : '') !== before) return; // اتغيرت وإحنا بنزامن: المرة الجاية
    if (merged.join('\n') !== lines.filter(isNote).join('\n')) fs.writeFileSync(memoryFile, `${[...lines.filter((line) => !isNote(line)).join('\n').trimEnd().split('\n'), ...merged].join('\n')}\n`);
    fs.writeFileSync(baseFile, merged.join('\n'));
  } finally {
    syncing = false;
  }
}

// ---- التنبيهات والمتابعة ----
const pad = (n) => String(n).padStart(2, '0');
const clock = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const when = (at) => {
  const d = new Date(at);
  return d.toDateString() === new Date().toDateString() ? `النهارده ${clock(d)}` : `${d.getDate()}/${d.getMonth() + 1} ${clock(d)}`;
};
const taskLabel = (t) => (t.kind === 'watch' ? `👁 ${t.text}` : `⏰ ${when(t.at)}${t.repeat ? ' (بيتكرر)' : ''} · ${t.text}`);

function scheduleTool(name, a) {
  if (name === 'reminders') return say(schedule.list().map((t) => `#${t.id} ${taskLabel(t)}`).join('\n') || 'مفيش تنبيهات ولا متابعات');
  if (name === 'cancel') {
    const task = schedule.cancel(Number(a.id));
    return say(task ? `اتلغى: ${task.text}` : 'مفيش حاجة بالرقم ده');
  }
  if (schedule.list().length >= 20) return say('فيه 20 تنبيه ومتابعة شغالين: الغي حاجة منهم الأول');
  if (name === 'watch') {
    const task = schedule.add({ kind: 'watch', text: String(a.text), command: String(a.command), every: Math.max(10, Number(a.every_seconds) || 30) });
    return say(`#${task.id} المتابعة شغالة، وبيلي هيتنبه أول ما تحصل`);
  }
  const at = a.at ? new Date(String(a.at).trim().replace(' ', 'T')).getTime() : Date.now() + Number(a.minutes) * 60000;
  if (!(at > Date.now())) return say('الوقت ده فات أو مش مفهوم: ابعت minutes، أو at بصيغة YYYY-MM-DD HH:MM');
  const task = schedule.add({ kind: 'remind', text: String(a.text), at, repeat: Math.max(0, Number(a.repeat_minutes) || 0) });
  return say(`#${task.id} بيلي هيتنبه ${when(at)}`);
}

// وقت التنبيه جه (أو اللي بنتابعه حصل): الشات يفتح بالتنبيه ونغمة، الكاركتر ينط، ويتقال بالصوت لو فيه مفتاح
function alertBilly(task, detail) {
  revealChat();
  toChat({ type: 'alert', text: detail ? `${task.text}\n${detail}` : task.text });
  send({ react: true, emote: '⏰' });
  if (voiceKey()) speakOut(task.text);
}

// "حاضر" فورية أول ما الطلب الصوتي يتفهم، والتنفيذ شغال. بتتولّد مرة واحدة لكل صوت وتتحفظ، وبعدها بتتشغل من الملف من غير حصة Gemini.
function acknowledge() {
  const file = path.join(app.getPath('userData'), `ack-${settings.voice}.pcm`);
  if (fs.existsSync(file)) return playChunk(fs.readFileSync(file));
  voice.speak(voiceKey(), settings.voice, 'حاضر', playChunk).then((pcm) => fs.writeFileSync(file, pcm), () => {}); // لو النطق فشل: من غير "حاضر" المرة دي
}

// auto = طلب بدأه البرنامج نفسه (ملخص الصبح): مابيتسجّلش ومابياخدش الملفات المرمية ولا "بص على الشاشة"
function ask(text, byVoice, auto = false) {
  if (job) return;
  const now = new Date();
  let prompt = text;
  if (!auto) {
    fs.appendFileSync(historyFile, `${day(now)} ${clock(now)} | ${text.replace(/\s+/g, ' ').slice(0, 200)}\n`);
    // اسم ترتيب محفوظ لوحده (زي "صباح الخير"): بيتنفذ على طول من غير المساعد
    const layout = Object.keys(layouts()).find((name) => plain(name) === plain(text));
    if (layout) return runLayout(layout, byVoice);
    if (Date.now() < dropped.until) prompt = `بيلي رمى عليك ${dropped.paths.length > 1 ? 'الملفات دي' : 'الملف ده'}:\n${dropped.paths.join('\n')}\n\n${prompt}`;
    if (Date.now() < lookUntil) prompt = LOOK + prompt;
    dropped = { paths: [], until: 0 };
    lookUntil = 0;
  }
  spoken = byVoice;
  lastText = '';
  doing = THINKING;
  moodUntil = 0;
  job = brain.ask({
    prompt,
    cwd: settings.cwd,
    mode: settings.mode,
    sessionId,
    mcpConfig: mcpConfigFile,
    persona: `${fs.readFileSync(path.join(__dirname, 'persona.txt'), 'utf8')}\n\nالوقت دلوقتي: ${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${clock(now)}\n\nالجهاز ده: ${site() || 'مش محدد (بيتحدد من القايمة ← الإعدادات ← الجهاز ده)'} (اسم الكمبيوتر ${os.hostname()})\n\nترتيبات الشبابيك المحفوظة على الجهاز ده: ${Object.keys(layouts()).join('، ') || '(مفيش)'}\n\nالشغلانات اللي اتعلّمتها على الجهاز ده: ${Object.keys(skills()).join('، ') || '(مفيش)'}\n\nالذاكرة (اللي انت حافظه عن بيلي لحد دلوقتي):\n${notes().join('\n') || '(لسه فاضية)'}`,
    onEvent: onBrainEvent,
  });
  wake();
}
// ملخص الصبح: مرة في اليوم، أول ما بيلي يبقى على الجهاز من بعد 5 الصبح. بيرجّع true لو بدأ.
const BRIEF = 'ده طلب تلقائي من البرنامج مش من بيلي: ملخص الصبح. سلّم على بيلي في جملة، وبعدها في سطرين تلاتة بالكتير قوله التنبيهات والمتابعات الشغالة (لو فيه)، وآخر حاجة كان شغال عليها معاك وممكن يكمّلها (لو فيه). من غير أدوات، ومن غير أسئلة، ومن غير ما تسرد الطلبات واحد واحد.';
function brief() {
  const now = new Date();
  if (settings.brief === false || settings.briefed === day(now) || now.getHours() < 5 || job || listening || !schedule) return false;
  settings.briefed = day(now);
  saveSettings();
  const lines = fs.existsSync(historyFile) ? fs.readFileSync(historyFile, 'utf8').split('\n').filter(Boolean) : [];
  if (lines.length > 300) fs.writeFileSync(historyFile, `${lines.slice(-150).join('\n')}\n`);
  const past = lines.filter((line) => !line.startsWith(day(now))).slice(-15);
  const due = schedule.list().map(taskLabel);
  if (!past.length && !due.length) return false; // مفيش حاجة تتقال
  revealChat();
  toChat({ type: 'note', text: '☀️ ملخص الصبح' });
  toChat({ type: 'busy' });
  send({ act: 'wave', emote: '☀️' });
  ask(`${BRIEF}\n\nالتنبيهات والمتابعات:\n${due.join('\n') || '(مفيش)'}\n\nآخر طلبات بيلي قبل النهارده:\n${past.join('\n') || '(مفيش)'}`, false, true);
  return true;
}
ipcMain.on('chat:send', (_e, text) => {
  if (!job) send({ act: 'nod', emote: '👍' }); // استلم الطلب
  ask(text, false);
});

ipcMain.on('voice:listen', toggleListen);
ipcMain.on('voice:clapped', called);
ipcMain.on('voice:test', testVoice);
ipcMain.on('voice:listening', (_e, on) => {
  listening = on;
  if (on && (state === 'walk' || state === 'sleep' || state === 'peek')) wake(); // يقف يسمع
  else send();
});
// التسجيل خلص: نحوّله لنص ونبعته كأنه اتكتب
ipcMain.on('voice:heard', async (_e, audio) => {
  let text;
  try {
    text = await voice.listen(voiceKey(), Buffer.from(audio));
  } catch (e) {
    toChat({ type: 'done', error: true, text: `الصوت: ${voiceError(e)}` });
    return;
  }
  if (!text) {
    toChat({ type: 'done', error: true, text: 'ماسمعتش كلام.' });
    return;
  }
  revealChat();
  toChat({ type: 'heard', text });
  if (!job) acknowledge();
  ask(text, true);
});
// بيلي لصق المفتاح: نتأكد إنه شغال وبعدين نحفظه مشفّر
ipcMain.handle('voice:key', async (_e, key) => {
  try {
    await voice.check(key);
  } catch (e) {
    return { error: e.message };
  }
  fs.writeFileSync(voiceKeyFile, safeStorage.encryptString(key));
  return {};
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // بيلي فتح البرنامج تاني وهو شغال (دبل كليك على الأيقونة): مفيش نسخة تانية بتفتح، فالشات يظهر والكاركتر ينط عشان يبان إنه شغال
  app.on('second-instance', () => {
    revealChat();
    send({ react: true, emote: '👋' });
  });
  app.whenReady().then(async () => {
    loadSettings();
    // صوت الجهاز (اللي طالع من السماعات) لتسجيل الاجتماع: شباك الشات بيطلبه بـ getDisplayMedia، والصورة اللي معاه مابتتستخدمش
    session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
      desktopCapturer.getSources({ types: ['screen'] }).then((sources) => callback({ video: sources[0], audio: 'loopback' }));
    });
    permPort = await startToolServer();
    // بيتبعت لـClaude Code مع كل طلب: سيرفر الأدوات بتاعنا ومعاه عنوان البرنامج وكلمة السر بتاعة التشغيلة دي
    mcpConfigFile = path.join(app.getPath('userData'), 'mcp.json');
    const mcp = (extra) => JSON.stringify({
      mcpServers: {
        deskpet: {
          // Electron نفسه بيشتغل كـNode، عشان البرنامج المتسطب مايحتاجش Node على الجهاز
          command: process.execPath,
          args: [path.join(__dirname, 'deskpet-mcp.js')],
          env: { ELECTRON_RUN_AS_NODE: '1', DESKPET_PORT: String(permPort), DESKPET_TOKEN: permToken, ...extra },
          alwaysLoad: true, // أدواتنا قدام Claude من أول الطلب، من غير خطوة بحث عنها (بتوفر حوالي 3 ثواني في كل طلب بيستخدمها)
        },
      },
    });
    fs.writeFileSync(mcpConfigFile, mcp({}));
    helperConfigFile = path.join(app.getPath('userData'), 'mcp-helper.json');
    fs.writeFileSync(helperConfigFile, mcp({ DESKPET_HELPER: '1' }));
    memoryFile = path.join(app.getPath('userData'), 'memory.txt');
    if (!fs.existsSync(memoryFile)) fs.writeFileSync(memoryFile, 'ذاكرة بيلي: كل سطر بيبدأ بـ "- " ملاحظة المساعد حافظها عنك. عدّل أو امسح براحتك واحفظ الملف.\n');
    voiceKeyFile = path.join(app.getPath('userData'), 'voice.key');
    historyFile = path.join(app.getPath('userData'), 'history.txt');
    layoutsFile = path.join(app.getPath('userData'), 'layouts.json');
    skillsFile = path.join(app.getPath('userData'), 'skills.json');
    globalShortcut.register(HOTKEY, toggleListen);
    globalShortcut.register(LOOK_HOTKEY, lookAndListen);
    if (app.isPackaged) { // النسخة المتسطبة بس: بعد 20 ثانية من الفتح، وكل 6 ساعات
      setTimeout(checkUpdate, 20000, true);
      setInterval(checkUpdate, 6 * 3600 * 1000);
      // أول فتحة بعد تحديث: يقول إنه اتحدّث (الإصدار اللي فات محفوظ في الإعدادات)
      if (settings.version && settings.version !== app.getVersion()) setTimeout(() => send({ emote: `⬆️ ${app.getVersion()}` }), 6000);
      if (settings.version !== app.getVersion()) {
        settings.version = app.getVersion();
        saveSettings();
      }
    }
    setTimeout(syncMemory, 10000);
    setInterval(syncMemory, SYNC_EVERY_MS);
    startWake();
    createWindows();
    // أيقونة جنب الساعة: كليك شمال أو يمين عليها بيفتح نفس قايمة الكاركتر
    tray = new Tray(path.join(__dirname, 'assets', 'icon.png'));
    tray.setToolTip('DeskPet');
    const trayMenu = () => tray.popUpContextMenu(Menu.buildFromTemplate(menuTemplate()));
    tray.on('click', trayMenu);
    tray.on('right-click', trayMenu);
    if (SELFTEST) runSelfTest();
  });
  app.on('before-quit', () => {
    quitting = true;
    clearInterval(timer);
    desk.stop();
    if (waker) waker.kill();
    if (job) job.kill();
  });
}

// فحص سريع: يشغّل الشباك 3 ثواني، يصوّره، ويكتب تقرير جنب الملفات
function runSelfTest() {
  const report = { ready: false, console: [] };
  const skinArg = process.argv.find((a) => a.startsWith('--skin='));
  if (skinArg) settings.skin = skinArg.slice(7); // للفحص بس، مش بيتحفظ
  ipcMain.once('pet:ready', () => { report.ready = true; });
  win.webContents.on('console-message', (e) => report.console.push(e.message));
  chatWin.webContents.on('console-message', (e) => report.console.push(`chat: ${e.message}`));
  setTimeout(async () => {
    const shot = await win.webContents.capturePage();
    fs.writeFileSync(path.join(__dirname, 'selftest.png'), shot.toPNG());
    Object.assign(report, {
      electron: process.versions.electron,
      bounds: win.getBounds(),
      workArea: area(),
      visible: win.isVisible(),
      alwaysOnTop: win.isAlwaysOnTop(),
      state,
      skin: settings.skin,
      scaleFactor: screen.getDisplayMatching(win.getBounds()).scaleFactor,
      canEncrypt: safeStorage.isEncryptionAvailable(),
      hotkey: globalShortcut.isRegistered(HOTKEY),
      tray: !tray.isDestroyed(),
      autostart: app.getLoginItemSettings(LOGIN).openAtLogin,
      permPort,
    });
    toggleChat();
    await new Promise((done) => { setTimeout(done, 600); });
    fs.writeFileSync(path.join(__dirname, 'selftest-chat.png'), (await chatWin.webContents.capturePage()).toPNG());
    report.chat = { visible: chatOpen(), bounds: chatWin.getBounds() };
    fs.writeFileSync(path.join(__dirname, 'selftest.json'), JSON.stringify(report, null, 1));
    walkTo(minX(), 'idle'); // نقفل والكاركتر ماشي: لازم يقفل من غير رسالة خطأ
    app.quit();
  }, 3000);
}
