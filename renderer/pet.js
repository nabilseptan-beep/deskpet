/* global SKINS, PROPS, OCCASIONS, Pet3D */
const stage = document.getElementById('stage');
const svg = document.getElementById('pet');
const host = window.petHost;
const cur = { skin: null, state: 'idle', dir: 1, mood: '', point: 0 };
const emote = document.getElementById('emote');
const saying = document.getElementById('say');
const rec = document.getElementById('rec');
const doing = document.getElementById('doing');
const occasion = document.getElementById('occasion');
let emoteTimer = 0;
let actTimer = 0;

// فقاعة فوق راسه: إيموجي (❤️ ⏰ 🎵) أو كلمتين ("صباح الخير")
function showEmote(text) {
  emote.textContent = text;
  emote.className = '';
  void emote.offsetWidth; // عشان الحركة تبدأ من الأول لو لسه فيه فقاعة ظاهرة
  emote.className = text.length > 2 ? 'show words' : 'show';
  clearTimeout(emoteTimer);
  emoteTimer = setTimeout(() => { emote.className = ''; }, 2600);
}

// حركة لمرة واحدة (wave, jump, dance, stretch, look, shake): pet.css بيحركها على الكرتون والـ3D
function act(name) {
  stage.dataset.act = name;
  if (SKINS[cur.skin].is3d) Pet3D.act(name);
  clearTimeout(actTimer);
  actTimer = setTimeout(() => { delete stage.dataset.act; }, 2400);
}

function build(skinId) {
  const skin = SKINS[skinId];
  svg.innerHTML =
    '<g class="flip">' +
    `<g class="base">${skin.base || ''}</g>` +
    `<g class="pose"><g class="rig">${skin.body}</g></g>` +
    PROPS +
    '</g>' +
    '<g class="zz"><path d="M196 40 h16 l-16 18 h16"/><path class="z2" d="M218 14 h10 l-10 11 h10"/></g>';
}

function apply(d) {
  if (d.skin && d.skin !== cur.skin) {
    cur.skin = d.skin;
    build(d.skin);
  }
  if (d.state) cur.state = d.state;
  if (d.dir) cur.dir = d.dir;
  if (d.scale) document.documentElement.style.setProperty('--scale', d.scale);
  if (d.mood !== undefined) cur.mood = d.mood;
  // وهو بيشاور الفقاعة بتبدأ بـ👈 أو 👉: دراعه بيتمد ناحية المكان
  if (d.say !== undefined) cur.point = d.say.startsWith('👈') ? -1 : d.say.startsWith('👉') ? 1 : 0;

  const skin = SKINS[cur.skin];
  const cls = [`skin-${cur.skin}`, `s-${cur.state}`, `prop-${skin.prop}`];
  if (skin.float) cls.push('float');
  if (cur.dir < 0 && cur.state === 'walk') cls.push('dir-l');
  if (d.air) cls.push('air');
  if (d.listening) cls.push('listening');
  // علامة ثابتة وهو بيسجّل اجتماع أو بيتعلّم شغلانة
  if (d.recording !== undefined) rec.textContent = d.recording;
  if (rec.textContent) cls.push('recording');
  // تعبير الوش في الكرتون (m-think / m-happy / m-oops / m-sleepy)، والنايم وشه نايم وخلاص
  if (cur.mood && cur.state !== 'sleep') cls.push(`m-${cur.mood}`);
  stage.className = cls.join(' ');

  if (skin.is3d) Pet3D.show(cur.skin, skin, cur.state, cur.dir, cur.mood, cur.point);
  else Pet3D.hide();

  // وهو بيشاور على حاجة: الكلام فوق راسه وثابت لحد ما يخلص
  if (d.say !== undefined) {
    saying.textContent = d.say;
    saying.className = d.say ? 'show' : '';
  }
  // بيعمل إيه دلوقتي (🔎 بيدوّر، ⌨️ بيكتب…): علامة ثابتة فوق راسه طول ما هو شغال
  if (d.doing !== undefined) {
    doing.textContent = d.doing;
    doing.className = d.doing ? 'show' : '';
  }
  // حاجة المناسبة اللي جنبه (فانوس، بالونات، علم…)
  if (d.occasion !== undefined && occasion.dataset.on !== d.occasion) {
    occasion.dataset.on = d.occasion;
    occasion.innerHTML = OCCASIONS[d.occasion] || '';
  }
  if (d.emote) showEmote(d.emote);
  if (d.act) act(d.act);
  if (d.react) {
    stage.classList.add('hop');
    setTimeout(() => stage.classList.remove('hop'), 500);
  }
}

if (host) {
  // جوه البرنامج: الماوس يعدّي من الشباك إلا لو فوق رسمة الكاركتر نفسها
  let over = false;
  const setOver = (hit) => {
    if (hit === over) return;
    over = hit;
    host.ignoreMouse(!hit);
  };
  // ضغطة من غير حركة = كليك (يفتح الشات). ضغطة مع سحب = بتشيله وتحطه في أي مكان.
  let press = null;
  const track = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    setOver(!!el && el !== svg && svg.contains(el));
  };
  // وهو متشال الشباك لازم يفضل ماسك الماوس، فمش بنحدّث غير لما يتساب
  window.addEventListener('mousemove', (e) => press || track(e));
  // البرنامج بيسأل (وملف بيتسحب مفيش mousemove): النقطة دي فوق الرسمة؟
  host.onProbe((x, y) => press || track({ clientX: x, clientY: y }));
  // تفاعل مع الماوس: أول ما يقرب منه بعد غياب (near)، وتحريكه فوقه رايح جاي = طبطبة (pet). البرنامج بيقرر يرد إزاي.
  let lastMove = 0;
  let rubFrom = 0;
  let rub = 0;
  window.addEventListener('mousemove', (e) => {
    const now = Date.now();
    if (now - lastMove > 30000) host.poke('near');
    lastMove = now;
    if (!over || press) return;
    if (now - rubFrom > 1500) {
      rubFrom = now;
      rub = 0;
    }
    rub += Math.abs(e.movementX) + Math.abs(e.movementY);
    if (rub > 400) {
      rub = 0;
      host.poke('pet');
    }
  });
  document.addEventListener('mouseleave', () => press || setOver(false));
  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    press = { x: e.screenX, y: e.screenY, moved: false };
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener('pointermove', (e) => {
    if (!press) return;
    const dx = e.screenX - press.x;
    const dy = e.screenY - press.y;
    if (!press.moved && Math.hypot(dx, dy) < 5) return;
    if (!press.moved) {
      press.moved = true;
      host.dragStart();
    }
    host.dragMove(dx, dy);
  });
  const release = (e) => {
    if (!press) return;
    if (press.moved) host.dragEnd();
    else host.click();
    press = null;
    track(e);
  };
  svg.addEventListener('pointerup', release);
  svg.addEventListener('pointercancel', release);
  window.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    host.menu();
  });
  // ملف بيتسحب من ويندوز ويترمي عليه. لازم نمنع الصفحة تفتحه مكانها.
  let offered = false;
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (!offered) showEmote('🤲');
    offered = true;
  });
  window.addEventListener('dragleave', (e) => {
    if (e.relatedTarget) return; // لسه جوه الشباك
    offered = false;
    setOver(false); // الملف مشي من غير ما يترمي: الماوس يرجع يعدّي من الشباك
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    offered = false;
    host.dropped([...e.dataTransfer.files]);
  });
  host.onUpdate(apply);
  host.ready();
} else {
  // معاينة في المتصفح: index.html?skin=genie&state=sleep&dir=-1&scale=1&bg=%23ddd&mood=think&say=👈 هنا&doing=🔎 بيدوّر&occasion=lantern&act=wave
  const q = new URLSearchParams(location.search);
  if (q.get('bg')) document.body.style.background = q.get('bg');
  apply({
    skin: q.get('skin') || 'casual',
    state: q.get('state') || 'idle',
    dir: Number(q.get('dir')) || 1,
    scale: Number(q.get('scale')) || 1,
    mood: q.get('mood') || '',
    say: q.get('say') || '',
    doing: q.get('doing') || '',
    occasion: q.get('occasion') || '',
  });
  if (q.get('act')) setInterval(() => act(q.get('act')), 1000);
}
