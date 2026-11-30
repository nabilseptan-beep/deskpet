const host = window.chatHost;
const card = document.getElementById('card');
const log = document.getElementById('log');
const input = document.getElementById('input');
const fresh = document.getElementById('new');
let busy = false;

const TOOLS = {
  Bash: 'يشغّل أمر',
  PowerShell: 'يشغّل أمر',
  Write: 'يكتب ملف',
  Edit: 'يعدّل ملف',
  Read: 'يقرا ملف',
  Glob: 'يدوّر على ملفات',
  Grep: 'يدوّر جوه الملفات',
  WebFetch: 'يفتح صفحة',
  WebSearch: 'يبحث على النت',
  mcp__deskpet__open: 'يفتح',
  mcp__deskpet__screenshot: 'يبص على الشاشة',
  mcp__deskpet__click: 'يدوس على الشاشة',
  mcp__deskpet__scroll: 'يقلّب الصفحة',
  mcp__deskpet__point: 'يشاور على الشاشة',
  mcp__deskpet__meeting: 'تسجيل الاجتماع',
  mcp__deskpet__learn: 'يتعلّم شغلانة',
  mcp__deskpet__team: 'يوزّع الشغل على مساعدين',
  mcp__deskpet__type: 'يكتب بالكيبورد',
  mcp__deskpet__key: 'يدوس زرار',
  mcp__deskpet__remind: 'ظبط تنبيه',
  mcp__deskpet__watch: 'يتابع',
  mcp__deskpet__reminders: 'يراجع التنبيهات',
  mcp__deskpet__cancel: 'لغى تنبيه',
  mcp__deskpet__remember: 'حفظ في الذاكرة',
  mcp__deskpet__forget: 'مسح من الذاكرة',
  mcp__deskpet__layout: 'ترتيب الشبابيك',
};
const toolName = (name) => TOOLS[name] || esc(name);
// أهم حاجة في مدخلات الأداة: الأمر أو الملف أو الرابط أو اللي هيتكتب
const what = (i) => i.command || i.file_path || i.pattern || i.url || i.query || i.target || i.text || i.keys || i.note || i.name || '';

function esc(s) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// ماركداون على القد: بلوكات كود، كود في السطر، وخط تقيل
function md(text) {
  return esc(text)
    .replace(/```\w*\n?([\s\S]*?)```/g, '<pre dir="ltr">$1</pre>')
    .replace(/`([^`\n]+)`/g, '<code dir="ltr">$1</code>')
    .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
}

function add(cls, html) {
  const el = document.createElement('div');
  el.className = cls;
  el.dir = 'auto';
  el.innerHTML = html;
  log.append(el);
  log.scrollTop = log.scrollHeight;
  return el;
}

function setBusy(on) {
  busy = on;
  card.classList.toggle('busy', on);
  document.getElementById('go').textContent = on ? 'وقّف' : 'ابعت';
  fresh.disabled = on;
}

function askPermission({ id, tool, input: toolInput }) {
  // why = جملة بيكتبها المساعد عن اللي ناوي يعمله (أدوات الشاشة). لو مفيش أي وصف بنعرض المدخلات زي ما هي.
  const shown = what(toolInput) || (toolInput.why ? '' : JSON.stringify(toolInput));
  const el = add('ask',
    `<b>محتاج إذنك: ${toolName(tool)}</b>` +
    (toolInput.why ? `<div>${esc(toolInput.why)}</div>` : '') +
    (shown ? `<pre dir="auto">${esc(shown)}</pre>` : '') +
    '<div class="row"><button class="yes">اسمح</button><button class="no">ارفض</button></div>');
  el.dataset.id = id;
  const answer = (allow) => {
    el.dataset.answer = allow ? 'اتسمح ✓' : 'اترفض ✕';
    host.permission(id, allow);
  };
  el.querySelector('.yes').onclick = () => answer(true);
  el.querySelector('.no').onclick = () => answer(false);
}

function askKey() {
  const el = add('ask',
    '<b>مفتاح الصوت (Gemini)</b>' +
    '<div>الصق مفتاح الـAPI هنا. بيتحفظ مشفّر على جهازك وبس.</div>' +
    '<input type="password" dir="ltr">' +
    '<div class="row"><button class="yes">احفظ</button><button class="no">إلغاء</button></div>');
  const field = el.querySelector('input');
  field.focus();
  el.querySelector('.no').onclick = () => el.remove();
  el.querySelector('.yes').onclick = async () => {
    const result = await host.saveKey(field.value.trim());
    if (result.error) {
      add('note', `المفتاح ماشتغلش: ${esc(result.error)}`);
      return;
    }
    el.innerHTML = '<b>مفتاح الصوت اتحفظ ✓</b><div>اختبره دلوقتي، أو في أي وقت من كليك يمين ← الصوت ← اختبر المفتاح.</div>' +
      '<div class="row"><button class="yes">اختبر المفتاح</button></div>';
    el.querySelector('.yes').onclick = () => {
      el.remove();
      host.testVoice();
    };
  };
}

// ---------- الصوت ----------

// الرد بييجي حتت صوت خام (16-bit، 24000Hz، مونو) وهو لسه بيتولّد، فكل حتة بتتشغّل ورا اللي قبلها على طول
const speaker = new AudioContext({ sampleRate: 24000 });
const playing = new Set(); // الحتت اللي شغالة أو مستنية دورها
let nextAt = 0; // معاد بداية الحتة الجاية
let rec = null; // لو بيسجّل دلوقتي: دالة بتوقف التسجيل

function speakChunk(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const buffer = speaker.createBuffer(1, bytes.byteLength >> 1, 24000);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true) / 32768;
  const source = speaker.createBufferSource();
  source.buffer = buffer;
  source.connect(speaker.destination);
  nextAt = Math.max(nextAt, speaker.currentTime + 0.15); // هامش صغير في الأول عشان الصوت مايقطّعش
  source.start(nextAt);
  nextAt += buffer.duration;
  playing.add(source);
  source.onended = () => playing.delete(source);
}

function hush() {
  for (const source of playing) source.stop();
  playing.clear();
  nextAt = 0;
}

function setListening(on) {
  card.classList.toggle('listening', on);
  input.placeholder = on ? 'بسمعك… اتكلم' : 'اكتب اللي محتاجه…';
  host.listening(on);
}

// نغمة من نوتتين ورا بعض، عشان يعرف من غير ما يبص على الكاركتر: طالعة = "سامعك، اتكلم"، نازلة = "سمعت طلبك"
function chime(notes) {
  notes.forEach((note, i) => {
    const tone = speaker.createOscillator();
    const volume = speaker.createGain();
    volume.gain.value = 0.2;
    tone.frequency.value = note;
    tone.connect(volume).connect(speaker.destination);
    tone.start(speaker.currentTime + i * 0.12);
    tone.stop(speaker.currentTime + (i + 1) * 0.12);
  });
}

async function startListening() {
  hush(); // مايسجّلش صوته هو
  chime([660, 990]);
  await new Promise((done) => { setTimeout(done, 300); }); // النغمة تخلص قبل ما التسجيل يبدأ
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream);
  const chunks = [];
  const ctx = new AudioContext();
  const analyser = ctx.createAnalyser();
  ctx.createMediaStreamSource(stream).connect(analyser);
  const wave = new Float32Array(analyser.fftSize);
  const began = Date.now();
  let spoke = 0; // آخر لحظة كان فيها صوت
  // بيقف لوحده: بعد 0.9 ثانية سكوت من آخر كلام، أو 6 ثواني من غير أي كلام، أو 30 ثانية في المجمل
  const watch = setInterval(() => {
    analyser.getFloatTimeDomainData(wave);
    const now = Date.now();
    if (Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length) > 0.02) spoke = now;
    if ((spoke ? now - spoke > 900 : now - began > 6000) || now - began > 30000) rec();
  }, 100);
  rec = () => {
    rec = null;
    clearInterval(watch);
    recorder.stop();
  };
  recorder.ondataavailable = (e) => chunks.push(e.data);
  recorder.onstop = async () => {
    stream.getTracks().forEach((track) => track.stop());
    ctx.close();
    setListening(false);
    if (!spoke) return; // ماتكلمش
    chime([990, 660]);
    setBusy(true);
    host.heard(await new Blob(chunks).arrayBuffer());
  };
  recorder.start();
  setListening(true);
}

// تسجيل الاجتماع: صوت الجهاز (اللي بيقوله الطرف التاني في السماعة) والمايك في تسجيل واحد، بيتقطّع حتت وكل حتة فيها كلام تتبعت تتكتب
let meetingOver = null; // لو بيسجّل: دالة بتقفل وتبعت آخر حتة
async function recordMeeting(partMs, quietMs) {
  const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
  let system = null;
  try {
    system = await navigator.mediaDevices.getDisplayMedia({ audio: true, video: true });
    system.getVideoTracks().forEach((track) => track.stop()); // الصورة مش مطلوبة
  } catch {
    // صوت الجهاز مش متاح على النظام ده: نكمّل بالمايك
  }
  const heard = !!system && system.getAudioTracks().length > 0;
  const ctx = new AudioContext();
  const mix = ctx.createMediaStreamDestination();
  const meter = ctx.createAnalyser();
  for (const stream of heard ? [mic, system] : [mic]) {
    const source = ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
    source.connect(mix);
    source.connect(meter);
  }
  const wave = new Float32Array(meter.fftSize);
  let part; // الحتة اللي بتتسجّل دلوقتي
  let last = null; // آخر حتة في الاجتماع
  let sound = Date.now(); // آخر لحظة كان فيها صوت
  const begin = () => {
    const mine = { recorder: new MediaRecorder(mix.stream), chunks: [], at: Date.now(), loud: false };
    mine.recorder.ondataavailable = (e) => mine.chunks.push(e.data);
    mine.recorder.onstop = async () => {
      if (mine.loud) host.meetingPart(await new Blob(mine.chunks).arrayBuffer(), mine.at); // السكوت مابيتبعتش
      if (mine !== last) return;
      [mic, system].forEach((stream) => stream && stream.getTracks().forEach((track) => track.stop()));
      ctx.close();
      host.meetingEnded();
    };
    mine.recorder.start();
    part = mine;
  };
  const watch = setInterval(() => {
    meter.getFloatTimeDomainData(wave);
    const now = Date.now();
    if (Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length) > 0.015) {
      part.loud = true;
      sound = now;
    } else if (now - sound > quietMs) {
      sound = now; // مرة واحدة كل مدة سكوت
      host.meetingQuiet();
    }
  }, 200);
  const turn = setInterval(() => {
    part.recorder.stop();
    begin();
  }, partMs);
  meetingOver = () => {
    meetingOver = null;
    clearInterval(watch);
    clearInterval(turn);
    last = part;
    part.recorder.stop();
  };
  begin();
  if (!heard) host.meetingProblem('');
}

// النداء بالتسقيف: المايك مفتوح على طول من غير معالجة المتصفح (بتكتم الصوت الحاد)، والتحليل كله على الجهاز في clap.js
let clapping = false; // الإعداد: يسمع للتسقيف ولا لأ
let claps = null; // لو بيسمع دلوقتي: دالة بتقفله
async function setClaps(on) {
  if (on === clapping) return;
  clapping = on;
  if (claps) claps();
  if (!on) return;
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const ctx = new AudioContext();
  await ctx.audioWorklet.addModule('clap.js');
  const node = new AudioWorkletNode(ctx, 'claps', { numberOfOutputs: 0 });
  node.port.onmessage = () => host.clapped();
  ctx.createMediaStreamSource(stream).connect(node);
  const stop = () => {
    claps = null;
    stream.getTracks().forEach((track) => track.stop());
    ctx.close();
  };
  if (clapping) claps = stop;
  else stop(); // اتقفل من القايمة وهو لسه بيفتح المايك
}

function toggleListening() {
  if (rec) rec();
  else if (!busy) startListening().catch((e) => add('note', `المايك: ${esc(e.message)}`));
}

host.onEvent((ev) => {
  if (ev.type === 'config') {
    const folder = ev.cwd.split(/[\\/]/).filter(Boolean).pop();
    document.getElementById('meta').textContent = `${folder} · ${ev.mode}`;
    document.getElementById('meta').title = ev.cwd;
    setClaps(ev.claps).catch((e) => add('note', `المايك: ${esc(e.message)}`));
  } else if (ev.type === 'text') {
    add('bot', md(ev.text));
  } else if (ev.type === 'tool') {
    if (ev.name === 'ToolSearch') return; // خطوة داخلية بتاعة Claude Code، مالهاش معنى لبيلي
    const shown = (what(ev.input) || ev.input.why || '').slice(0, 160);
    add('tool', toolName(ev.name) + (shown ? `: <code dir="auto">${esc(shown)}</code>` : ''));
  } else if (ev.type === 'permission') {
    askPermission(ev);
  } else if (ev.type === 'permission-done') {
    const el = log.querySelector(`.ask[data-id="${ev.id}"]`);
    el.querySelector('.row').textContent = el.dataset.answer || 'اتلغى';
  } else if (ev.type === 'done') {
    setBusy(false);
    if (ev.text) add('note', esc(ev.text));
  } else if (ev.type === 'reset') {
    log.replaceChildren();
  } else if (ev.type === 'note') {
    add('note', esc(ev.text));
  } else if (ev.type === 'busy') {
    setBusy(true); // طلب بدأه البرنامج نفسه (ملخص الصبح)
  } else if (ev.type === 'alert') {
    add('alert', `⏰ ${esc(ev.text)}`);
    chime([880, 660, 880]);
  } else if (ev.type === 'key') {
    askKey();
  } else if (ev.type === 'listen') {
    toggleListening();
  } else if (ev.type === 'meeting') {
    if (ev.on) recordMeeting(ev.partMs, ev.quietMs).catch((e) => host.meetingProblem(e.message));
    else if (meetingOver) meetingOver();
    else host.meetingEnded(); // التسجيل مابدأش أصلاً
  } else if (ev.type === 'heard') {
    add('me', esc(ev.text));
  } else if (ev.type === 'speak') {
    speakChunk(ev.audio);
  }
});

// ملف اترمى على الشات: زي ما يترمي على الكاركتر (ومن غير ما الصفحة تفتحه مكانها)
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  host.dropped([...e.dataTransfer.files]);
});

document.getElementById('composer').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (busy || !text) return;
  add('me', esc(text));
  input.value = '';
  setBusy(true);
  host.send(text);
});
// Enter يبعت، Shift+Enter سطر جديد
input.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.shiftKey) return;
  e.preventDefault();
  e.target.form.requestSubmit();
});
// وهو شغال الزرار بيبقى "وقّف" (Enter مايوقفش عشان مايتقفلش بالغلط)
document.getElementById('go').addEventListener('click', (e) => {
  if (!busy) return;
  e.preventDefault();
  host.stop();
  hush();
});
document.getElementById('mic').addEventListener('click', () => host.listen());
fresh.addEventListener('click', () => {
  hush();
  host.newChat();
});
document.getElementById('close').addEventListener('click', () => host.close());
window.addEventListener('focus', () => input.focus());

host.ready();
