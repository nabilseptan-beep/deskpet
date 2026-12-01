/* global THREE3 */
// المجسمات الـ3D (assets/<id>.glb) بتتعرض على canvas ورا الـSVG.
// الحركة كلها محسوبة بالكود من غير ملفات أنيميشن، وفيه 3 أنواع حسب إعدادات الشكل في skins.js:
//   العادي: مشي على عضم المجسم | float: عوم | rigid: مجسم من غير عضم بيتنطط
// vendor/three.bundle.js = three@0.187 + GLTFLoader في ملف واحد، مبني بـ esbuild
// وبيحط اللي محتاجينه بس في window.THREE3.
const Pet3D = (() => {
  const { Scene, OrthographicCamera, WebGLRenderer, HemisphereLight, DirectionalLight, Group, Quaternion, Vector3, GLTFLoader } = THREE3;
  const canvas = document.getElementById('pet3d');
  const AX = new Vector3(1, 0, 0);
  const AY = new Vector3(0, 1, 0);
  const AZ = new Vector3(0, 0, 1);
  const FIX_YAW = -Math.PI / 2; // مجسمات Tripo بتطلع باصة ناحية X، بنلفّها تبص للكاميرا
  const HEIGHT = 250; // طول الكاركتر بوحدات الـviewBox (240×300)، وممكن الشكل يغيّره بـ height
  const FLOOR = 9; // الأرض: 300 - 291

  let renderer, scene, camera;
  const models = new Map(); // id → المجسم بعد التحميل
  let cur = null; // المجسم المعروض دلوقتي
  let raf = 0;
  let state = 'idle';
  let dir = 1;
  let mood = ''; // تعبيره بجسمه: think / happy / oops / sleepy
  let point = 0; // بيشاور على حاجة ناحية شمال الشاشة (-1) أو يمينها (1)
  let gesture = ''; // حركة لمرة واحدة بالإيدين والراس، لحد gestureEnd
  let gestureEnd = 0;
  let ease = 1; // قد إيه العضم بيقرّب من وضعه الجديد في الفريم ده (1 = على طول)
  const pq = new Quaternion();
  const yq = new Quaternion();
  const q1 = new Quaternion();
  const q2 = new Quaternion();
  const q3 = new Quaternion();
  const qt = new Quaternion();
  const va = new Vector3();
  const vb = new Vector3();
  const rx = (a) => q1.setFromAxisAngle(AX, a);
  // ميل لقدام + ميل على الجنب + لفّة يمين وشمال (للراس)
  const lean = (pitch, roll, yaw) => rx(pitch).premultiply(q3.setFromAxisAngle(AZ, roll)).premultiply(q3.setFromAxisAngle(AY, yaw));

  // يلف العضمة فوق وضعها الأصلي، والزاوية محسوبة باتجاهات الكاركتر نفسه:
  // X شماله، Y فوق، Z قدامه
  function setRot(m, bone, q) {
    bone.parent.getWorldQuaternion(pq);
    m.yaw.getWorldQuaternion(yq);
    pq.premultiply(yq.invert());
    qt.copy(pq).invert().multiply(q).multiply(pq).multiply(m.rest.get(bone));
    bone.quaternion.slerp(qt, ease); // بينتقل للوضع الجديد بنعومة بدل ما ينط له
  }

  // دوران يودّي العضمة من اتجاه (ax,ay,az) لاتجاه (bx,by,bz) + لفّة حوالين نفسها
  function aim(ax, ay, az, bx, by, bz, twist) {
    va.set(ax, ay, az).normalize();
    vb.set(bx, by, bz).normalize();
    q1.setFromUnitVectors(va, vb);
    return q2.setFromAxisAngle(vb, twist).multiply(q1);
  }

  // بيرجّع زاوية مرجحة الرجل (المشي) عشان animate يظبط ارتفاع الجسم عليها
  function pose(m, t) {
    const { rig } = m;
    const fly = m.cfg.float;
    const walk = state === 'walk';
    const work = state === 'work' || state === 'sit'; // قاعد على مكتبه = بيشتغل على خفيف
    const sleep = state === 'sleep';
    const held = state === 'held';
    const act = t < gestureEnd ? gesture : '';
    const feel = sleep || held ? '' : mood;
    const ph = t * 9;
    const swing = walk && !fly ? 0.5 * Math.sin(ph) : 0;

    let nod = sleep ? (fly ? 0.5 : 0.7) + 0.03 * Math.sin(t * 1.5) : work ? 0.15 : 0.04 * Math.sin(t * 1.3);
    let tilt = 0;
    let turn = 0;
    if (feel === 'think') {
      nod = -0.12;
      tilt = 0.16;
    } else if (feel === 'happy') {
      nod = -0.18;
    } else if (feel === 'oops') {
      nod = 0.06;
      tilt = -0.22;
    } else if (feel === 'sleepy' && !work) {
      nod = 0.12 + 0.3 * Math.max(0, Math.sin(t * 0.9)) ** 3; // بينعس وراسه بتقع
    }
    if (act === 'nod') nod += 0.3 * Math.max(0, Math.sin(t * 10));
    if (act === 'shake') turn = 0.4 * Math.sin(t * 14);
    if (act === 'look') turn = 0.6 * Math.sin(t * 3.1);
    setRot(m, rig.spine, rx(sleep ? (fly ? 0.1 : 0.3) : work || walk ? 0.07 : 0));
    setRot(m, rig.head, lean(nod, tilt, turn));

    for (const { upper, fore, side: s } of rig.arms) {
      // في وضع الـT الدراع ممدود على X. u = اتجاه العضد، f = اتجاه الساعد
      let u, f;
      if (held) {
        // متشال: متعلق من إيديه
        u = [0.4 * s, 0.9, 0];
        f = [0.15 * s, 1, 0];
      } else if (point === s) {
        // بيشاور على حاجة جنبه
        u = [s, 0.1, 0.3];
        f = [s, 0.14, 0.25];
      } else if (act === 'wave' && s > 0) {
        u = [0.75, 0.5, 0.15];
        f = [0.25 + 0.45 * Math.sin(t * 11), 1, 0.2];
      } else if (act === 'stretch') {
        u = [0.55 * s, 0.8, -0.15];
        f = [0.75 * s, 0.65, -0.15];
      } else if (act === 'dance') {
        u = [0.7 * s, 0.1 + 0.5 * Math.sin(t * 8 + s * 1.2), 0.35];
        f = [0.15 * s, 1, 0.3];
      } else if (feel === 'think') {
        // إيد على دقنه، والتانية ساندة كوعها
        u = s > 0 ? [0.25, -0.75, 0.6] : [-0.2, -0.9, 0.35];
        f = s > 0 ? [-0.7, 0.9, 0.45] : [0.95, 0.05, 0.4];
      } else if (feel === 'happy') {
        u = [0.55 * s, 0.8, 0.1];
        f = [(0.3 + 0.12 * Math.sin(t * 13)) * s, 1, 0.05];
      } else if (feel === 'oops') {
        // مش عارف: كتافه وإيديه مفتوحة
        u = [0.35 * s, -0.9, 0.15];
        f = [0.95 * s, 0.3, 0.3];
      } else if (sleep && !fly) {
        // نايم على مكتبه: دراعاته مطبّقة قدامه
        u = [0.3 * s, -0.5, 0.8];
        f = [-0.85 * s, -0.05, 0.5];
      } else if (work) {
        const tap = 0.08 * Math.sin(t * 14 + s);
        u = [0.1 * s, -0.8, 0.6];
        f = [-0.12 * s, -0.1 + tap, 1];
      } else if (m.cfg.cross) {
        u = [0.15 * s, -0.85, 0.5];
        f = [-s, 0.15, 0.35];
      } else if (fly) {
        const sway = 0.06 * Math.sin(t * 2 + s);
        u = [0.7 * s, -0.7 + sway, 0.1];
        f = [0.75 * s, -0.5 + sway, 0.45];
      } else {
        const a = s * swing * 0.8; // عكس الرجل اللي في نفس الناحية
        u = [0.28 * s, -Math.cos(a), -Math.sin(a)];
        f = [0.2 * s, -Math.cos(a - 0.35), -Math.sin(a - 0.35)];
      }
      setRot(m, upper, aim(s, 0, 0, u[0], u[1], u[2], 0.6 * s));
      setRot(m, fore, aim(u[0], u[1], u[2], f[0], f[1], f[2], 0.7 * s));
    }
    for (const l of rig.legs) {
      if (held) {
        setRot(m, l.upper, rx(0.14 * Math.sin(t * 4 + l.side)));
        setRot(m, l.lower, rx(0.25));
      } else if (fly) {
        setRot(m, l.upper, rx((walk ? 0.45 : 0.12) + 0.05 * Math.sin(t * 2 + l.side)));
        setRot(m, l.lower, rx(0.35));
      } else {
        setRot(m, l.upper, rx(-l.side * swing));
        setRot(m, l.lower, rx(walk ? 0.6 * Math.max(0, l.side * Math.cos(ph)) : 0));
      }
    }
    return swing;
  }

  function animate(m, t) {
    const walk = state === 'walk';
    const sleep = state === 'sleep';
    m.turn += ((walk ? dir * (m.rig ? 1.1 : 0.9) : 0) - m.turn) * 0.15;
    m.yaw.rotation.y = m.turn;

    let y = 0;
    let pitch = 0;
    let roll = 0;
    if (!m.rig) {
      // مجسم من غير عضم: بيتنطط وهو ماشي ويميل لقدام وهو نايم
      y = walk ? Math.abs(Math.sin(t * 8)) * 14 : sleep ? 0 : state === 'work' || state === 'sit' ? Math.abs(Math.sin(t * 12)) * 1.5 : Math.sin(t * 2) * 2;
      roll = walk ? Math.sin(t * 8) * 0.08 : 0;
      pitch = sleep ? 0.2 + 0.02 * Math.sin(t * 1.5) : 0;
    } else {
      ease = 1 - Math.exp(-Math.max(0, t - m.at) * 12);
      m.at = t;
      const swing = pose(m, t);
      if (m.cfg.float) {
        y = sleep ? 5 + Math.sin(t * 1.2) * 3 : 12 + Math.sin(t * 2) * 6;
        pitch = walk ? 0.25 : 0;
      } else {
        // الرجل وهي ممرجحة بتقصر، فالجسم ينزل معاها عشان القدم تفضل على الأرض
        y = (state === 'idle' ? Math.sin(t * 2) * 1.5 : 0) - m.legLen * (1 - Math.cos(swing));
      }
    }
    m.yaw.rotation.x += (pitch - m.yaw.rotation.x) * 0.15;
    m.yaw.rotation.z = roll;
    m.place.position.y = m.baseY + y;
  }

  function frame(ms) {
    raf = requestAnimationFrame(frame);
    if (cur.ready) animate(cur, ms / 1000);
    renderer.render(scene, camera);
  }

  function init() {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(240, 300, false);
    scene = new Scene();
    camera = new OrthographicCamera(-120, 120, 300, 0, -1000, 1000);
    scene.add(new HemisphereLight(0xffffff, 0x9aa0ad, 2.4));
    const sun = new DirectionalLight(0xffffff, 1.6);
    sun.position.set(60, 200, 300);
    scene.add(sun);
  }

  // بيتعرّف على عضم المجسم من شكل الهيكل نفسه، لأن أسماء العضم بتختلف من مجسم للتاني
  function findRig(m) {
    const bones = [...m.rest.keys()];
    const kids = (b) => b.children.filter((c) => c.isBone);
    const at = (b) => b.getWorldPosition(new Vector3());
    const up = (b) => {
      const chain = [];
      for (let n = b; n && n.isBone; n = n.parent) chain.push(n);
      return chain;
    };
    // بيرجّع الجد المشترك لطرفين + السلسلتين من عنده لحد كل طرف
    const split = (a, b) => {
      const ca = up(a);
      const cb = up(b);
      const common = ca.find((n) => cb.includes(n));
      return { common, chains: [ca, cb].map((c) => c.slice(0, c.indexOf(common)).reverse()) };
    };

    const leaves = bones.filter((b) => !kids(b).length).map((b) => ({ b, p: at(b) }));
    leaves.sort((a, b) => a.p.y - b.p.y);
    // القدمين: أوطى طرفين. الإيدين: أبعد طرفين عن بعض أفقياً (المجسم واقف في وضع الـT)
    const toes = [leaves[0].b, leaves[1].b];
    let tips;
    let far = -1;
    for (const a of leaves) {
      for (const b of leaves) {
        const d = Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z);
        if (d > far) {
          far = d;
          tips = [a.b, b.b];
        }
      }
    }

    const legs = split(toes[0], toes[1]).chains.map((c) => ({ upper: c[0], lower: c[1] }));
    const armSplit = split(tips[0], tips[1]);
    const arms = armSplit.chains.map((c) => {
      const hand = [...c].reverse().find((b) => kids(b).length > 1) || c[c.length - 1];
      return { upper: hand.parent.parent, fore: hand.parent, hand };
    });
    const chest = armSplit.common;
    const top = leaves[leaves.length - 1].b;

    for (const a of arms) a.side = Math.sign(at(a.hand).x) || 1;
    for (const l of legs) l.side = Math.sign(at(l.upper).x) || 1;

    return { spine: chest.parent.isBone ? chest.parent : chest, head: top.parent, arms, legs };
  }

  // تصليح عيب في مجسمات Tripo: نقط قليلة (في الإيد غالباً) بتبقى مربوطة غلط بعضمة بعيدة
  // زي الراس، فبتتمط لما الدراع يتحرك. بنفك أي ربط بعضمة أبعد من 40% من طول المجسم.
  function dropFarWeights(mesh) {
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const bonePos = mesh.skeleton.bones.map((b) => b.getWorldPosition(new Vector3()));
    mesh.geometry.computeBoundingBox();
    const limit = 0.4 * (mesh.geometry.boundingBox.max.y - mesh.geometry.boundingBox.min.y);
    const w = [0, 0, 0, 0];
    for (let i = 0; i < position.count; i++) {
      mesh.getVertexPosition(i, va).applyMatrix4(mesh.matrixWorld);
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        w[k] = skinWeight.getComponent(i, k);
        if (w[k] > 0 && va.distanceTo(bonePos[skinIndex.getComponent(i, k)]) > limit) w[k] = 0;
        sum += w[k];
      }
      if (sum > 0) skinWeight.setXYZW(i, w[0] / sum, w[1] / sum, w[2] / sum, w[3] / sum);
    }
    skinWeight.needsUpdate = true;
  }

  async function load(m) {
    const bytes = window.petHost
      ? await window.petHost.model(m.id)
      : new Uint8Array(await (await fetch(`../assets/${m.id}.glb`)).arrayBuffer());
    const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');

    const fix = new Group();
    fix.rotation.y = FIX_YAW;
    fix.add(gltf.scene);
    m.yaw = new Group();
    m.yaw.rotation.order = 'YXZ';
    m.yaw.add(fix);
    m.place = new Group();
    m.place.add(m.yaw);
    m.place.visible = false;
    scene.add(m.place);
    m.turn = 0;
    m.rest = new Map();

    const meshes = [];
    gltf.scene.traverse((o) => {
      if (o.isBone) m.rest.set(o, o.quaternion.clone());
      if (o.isMesh) {
        o.frustumCulled = false;
        meshes.push(o);
      }
    });
    m.place.updateMatrixWorld(true);
    if (!m.cfg.rigid) {
      for (const mesh of meshes) if (mesh.isSkinnedMesh) dropFarWeights(mesh);
      m.rig = findRig(m);
      // القياس وهو واقف وقفته العادية، مهما كان بيعمل إيه لحظة التحميل
      const was = [state, mood, point, gestureEnd];
      [state, mood, point, gestureEnd, ease] = ['idle', '', 0, 0, 1];
      pose(m, 0);
      [state, mood, point, gestureEnd] = was;
      m.at = 0;
    }

    // نقيس المجسم وهو واقف، ونظبط حجمه ومكانه على الأرض
    m.place.updateMatrixWorld(true);
    const p = new Vector3();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const mesh of meshes) {
      const count = mesh.geometry.attributes.position.count;
      for (let i = 0; i < count; i += 5) {
        mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      }
    }
    const s = (m.cfg.height || HEIGHT) / (maxY - minY);
    m.legLen = m.rig ? (m.rig.legs[0].upper.getWorldPosition(p).y - minY) * s : 0;
    m.baseY = FLOOR - minY * s;
    m.place.scale.setScalar(s);
    m.place.position.set((-(minX + maxX) / 2) * s, m.baseY, 0);
    m.ready = true;
  }

  function show(id, cfg, nextState, nextDir, nextMood = '', nextPoint = 0) {
    state = nextState;
    dir = nextDir;
    mood = nextMood;
    point = nextPoint;
    canvas.style.display = 'block';
    if (!renderer) init();
    if (!models.has(id)) {
      const m = { id, cfg, ready: false };
      models.set(id, m);
      load(m).then(() => { m.place.visible = m === cur; }, (e) => console.error('3D load failed:', id, e));
    }
    cur = models.get(id);
    for (const m of models.values()) if (m.place) m.place.visible = m === cur;
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function hide() {
    canvas.style.display = 'none';
    cancelAnimationFrame(raf);
    raf = 0;
  }

  // حركة لمرة واحدة بالإيدين والراس (المجسمات اللي ليها عضم)، فوق حركة الجسم كله اللي في pet.css
  function act(name) {
    gesture = name;
    gestureEnd = performance.now() / 1000 + (name === 'wave' ? 1.5 : 2.2);
  }

  return { show, hide, act };
})();
