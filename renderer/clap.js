// بيتعرف على تسقيفتين ورا بعض من صوت المايك (بيشتغل جوه AudioWorklet في شباك الشات، حتة حتة كل 128 عيّنة).
// التسقيفة: صوت عالي بيطلع فجأة وبيخلص في أقل من عُشر ثانية. المطلوب اتنين قد بعض بينهم 0.12 لـ 0.6 ثانية،
// قبلهم هدوء وبعدهم مفيش تالتة: كده الكلام والكتابة على الكيبورد والتصفيق المتواصل مايتحسبوش.
// الأرقام مظبوطة على تسقيف بيلي الحقيقي على مايك المكتب (أعلى عيّنة 0.24 لـ 1، والكلام حواليه مابيعدّيش 0.1).
class Claps {
  constructor(rate, minPeak = 0.2) {
    this.rate = rate;
    this.minPeak = minPeak; // أعلى عيّنة في التسقيفة لازم توصل للقيمة دي (1 = أقصى ما المايك يسجّل)
    this.last = 0; // آخر عيّنة من الحتة اللي فاتت
    this.now = 0; // الوقت بالثواني
    this.floor = null; // مستوى الهدوء (ديسيبل) بيتحدّث على مهله
    this.past = []; // [وقت، طاقة] لآخر ثانية ونص
    this.hit = null; // صوت حاد لسه بيتقيّم
    this.first = null; // آخر تسقيفة اتأكدت
    this.pair = null; // تاني تسقيفة في اتنين مستنيين نتأكد إن مفيش تالتة
  }

  // متوسط الطاقة (ديسيبل) بين وقتين
  level(from, to) {
    let sum = 0;
    let count = 0;
    for (const [at, energy] of this.past) {
      if (at < from || at > to) continue;
      sum += energy;
      count++;
    }
    return count ? 10 * Math.log10(sum / count + 1e-12) : -120;
  }

  // بتاخد حتة صوت وبترجّع true لو التسقيفتين اكتملوا عندها
  push(block) {
    let energy = 0;
    let body = 0;
    let peak = 0;
    for (let i = 0; i < block.length; i++) {
      const edge = block[i] - this.last; // الفرق بين كل عيّنة واللي قبلها: بيبرز الصوت الحاد ويهدّي الدبدبة والخبط التخين
      this.last = block[i];
      energy += edge * edge;
      body += block[i] * block[i];
      peak = Math.max(peak, Math.abs(block[i]));
    }
    energy /= block.length;
    body /= block.length;
    const loud = 10 * Math.log10(energy + 1e-12);
    const now = this.now += block.length / this.rate;
    this.past.push([now, energy]);
    while (this.past[0][0] < now - 1.5) this.past.shift();
    if (this.floor === null) this.floor = loud;
    if (!this.hit) this.floor += (loud - this.floor) * (loud < this.floor ? 0.1 : 0.003);

    const hit = this.hit;
    if (hit && now - hit.at <= 0.012) {
      hit.top = Math.max(hit.top, loud);
      hit.peak = Math.max(hit.peak, peak);
      hit.edge += energy;
      hit.body += body;
    } else if (hit && loud > hit.top + 10) {
      // صوت أعلى بكتير جه فوق تكّة صغيرة (كيبورد مثلاً): هو اللي يتقيّم
      this.hit = { at: now, top: loud, peak, edge: energy, body, before: hit.before };
    } else if (hit && now - hit.at >= 0.11) {
      this.hit = null;
      // تسقيفة لو: عالية كفاية، حادة مش خبطة تخينة (خبط على المكتب)، وخلصت بسرعة (الكلام بيطوّل)
      if (hit.peak >= this.minPeak && hit.edge >= hit.body * 0.01 && this.level(hit.at + 0.06, now) <= hit.top - 10) this.clap(hit);
    } else if (!hit && loud >= this.floor + 22 && loud >= this.level(now - 0.012, now - 0.006) + 12) {
      // طلع فجأة: أعلى من الهدوء بكتير ومن اللي قبله بلحظة
      this.hit = { at: now, top: loud, peak, edge: energy, body, before: this.level(now - 0.45, now - 0.02) };
    }
    if (!this.pair || now < this.pair.until || this.hit) return false; // لو في صوت لسه بيتقيّم نستناه: ممكن يطلع تالتة
    this.pair = null;
    this.first = null;
    return true;
  }

  clap(hit) {
    const first = this.first;
    const gap = first ? hit.at - first.at : 9;
    // "أولى" لو مفيش تسقيفة قبلها بشوية وكان قبلها هدوء
    hit.lone = gap > 0.6 && hit.before <= hit.top - 15;
    this.first = hit;
    if (this.pair) { this.pair = null; return; } // تالتة ورا الاتنين: تصفيق متواصل، مش نداء
    if (first && first.lone && gap >= 0.12 && gap <= 0.6 && Math.abs(hit.top - first.top) <= 12) {
      this.pair = { until: hit.at + Math.max(0.35, gap + 0.1) }; // لو في تالتة بنفس الإيقاع هتيجي قبل كده
    }
  }
}

if (typeof registerProcessor === 'function') {
  registerProcessor('claps', class extends AudioWorkletProcessor {
    constructor() {
      super();
      this.claps = new Claps(sampleRate);
    }

    process(inputs) {
      if (inputs[0][0] && this.claps.push(inputs[0][0])) this.port.postMessage('clap');
      return true;
    }
  });
}
if (typeof module !== 'undefined') module.exports = Claps;
