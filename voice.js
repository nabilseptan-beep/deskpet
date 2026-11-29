// الصوت عن طريق Gemini API (المفتاح من Google AI Studio):
//   gemini-3.8-flash بيحوّل كلام بيلي لنص، و gemini-3.8-flash-tts بينطق الرد (ده اللي جوجل بترشحه للهجات المحلية).
// المفتاح بييجي من البرنامج (متخزن مشفّر على الجهاز) ومش بيتكتب في أي لوج.
const API = 'https://generativelanguage.googleapis.com/v1beta';

// الأصوات الجاهزة في Gemini TTS: عامة لكل اللغات، والموديل بيختار لهجة العربي من عنده في كل رد (فبتتغير من رد لرد)
const VOICES = [
  'Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir', 'Leda', 'Orus', 'Aoede', 'Callirrhoe', 'Autonoe',
  'Enceladus', 'Iapetus', 'Umbriel', 'Algieba', 'Despina', 'Erinome', 'Algenib', 'Rasalgethi', 'Laomedeia', 'Achernar',
  'Alnilam', 'Schedar', 'Gacrux', 'Pulcherrima', 'Achird', 'Zubenelgenubi', 'Vindemiatrix', 'Sadachbia', 'Sadaltager', 'Sulafat',
];

// أصوات مصرية من المكتبة الموسّعة (GET /voices?language_code=ar-EG فيها 92 صوت): اللهجة المصري جزء من الصوت نفسه فبتفضل ثابتة.
// الوصف مترجم من وصف جوجل لكل صوت.
const EGYPTIAN = [
  ['ar-eg-techagent-12', 'شاب ٢٦ · كلام عادي ودمه خفيف'],
  ['ar-eg-podcaster-5', 'شاب ٢٨ · مذيع، سريع وحماسي'],
  ['ar-eg-concierge-1', 'شاب ٢٢ · صوت فرِح وخفيف'],
  ['ar-eg-concierge-4', 'شاب ٢٦ · دافي ولطيف'],
  ['ar-eg-commercial-11', 'شاب ٢٨ · مباشر وعملي'],
  ['ar-eg-techagent-3', 'راجل ٣٤ · مباشر وعملي'],
  ['ar-eg-storyteller-8', 'راجل ٣٤ · كلام صحاب'],
  ['ar-eg-assistant-6', 'راجل ٣٩ · واثق وواضح'],
  ['ar-eg-podcaster-12', 'راجل ٤٤ · مذيع توك شو هادي'],
  ['ar-eg-podcaster-3', 'راجل ٤٥ · صوت تخين وهادي'],
  ['ar-eg-commercial-9', 'بنت ٢٨ · صوت فرِح وخفيف'],
  ['ar-eg-techagent-6', 'ست ٣٣ · طبيعي وواضح'],
  ['ar-eg-training-3', 'ست ٣٤ · طبيعي وواضح'],
  ['ar-eg-csagent-2', 'ست ٣٦ · ودودة وواضحة'],
];

const HEAR = 'Transcribe the speech in this audio exactly as spoken. It is usually Egyptian Arabic, sometimes mixed with English words. ' +
  'Reply with the transcript only, with no comments. If there is no speech, reply with nothing.';

async function request(key, path, body) {
  const res = await fetch(API + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (res.ok) return res;
  const raw = await res.text();
  let message = raw;
  try {
    message = JSON.parse(raw).error.message;
  } catch {
    // الرد مش JSON: نعرضه زي ما هو
  }
  throw new Error(`${res.status} ${message}`.slice(0, 300));
}

const call = async (key, path, body) => (await request(key, path, body)).json();

// بيتأكد إن المفتاح شغال (من غير ما يصرف من حصة النطق)
const check = (key) => call(key, '/models?pageSize=1');

// تسجيل صوتي (من المايك webm) → النص اللي اتقال
async function listen(key, audio, type = 'audio/webm') {
  const data = await call(key, '/models/gemini-3.8-flash:generateContent', {
    contents: [{
      parts: [
        { text: HEAR },
        { inline_data: { mime_type: type, data: audio.toString('base64') } },
      ],
    }],
    generationConfig: { temperature: 0 },
  });
  const parts = (data.candidates && data.candidates[0].content && data.candidates[0].content.parts) || [];
  return parts.map((part) => part.text || '').join('').trim();
}

// نص → صوت، حتة حتة وهو لسه بيتولّد (PCM خام: 16-bit، 24000Hz، مونو).
// onChunk بتتنادى مع كل حتة عشان تتشغّل على طول، والدالة بترجّع الصوت كله في الآخر.
async function speak(key, voice, text, onChunk) {
  const res = await request(key, '/interactions', {
    model: 'gemini-3.8-flash-tts',
    input: [{
      type: 'user_input',
      content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style: 'friendly and casual' }] }],
    }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice }] },
    stream: true,
  });
  // الرد أحداث SSE: كل سطر "data: {...}"، وحتت الصوت جوه أحداث step.delta
  const chunks = [];
  const decoder = new TextDecoder();
  let pending = '';
  for await (const part of res.body) {
    const lines = (pending + decoder.decode(part, { stream: true })).split(/\r?\n/);
    pending = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data: {')) continue;
      const event = JSON.parse(line.slice(6));
      if (event.event_type !== 'step.delta' || !event.delta.data) continue;
      const pcm = Buffer.from(event.delta.data, 'base64');
      chunks.push(pcm);
      onChunk(pcm);
    }
  }
  if (!chunks.length) throw new Error('الخدمة مارجّعتش صوت');
  return Buffer.concat(chunks);
}

// بيحط هيدر WAV على الصوت الخام (اختبار المفتاح بيرجّع الجملة المنطوقة للسمع كملف)
function wav(pcm) {
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + pcm.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16); // طول وصف الصيغة
  head.writeUInt16LE(1, 20); // PCM
  head.writeUInt16LE(1, 22); // مونو
  head.writeUInt32LE(24000, 24);
  head.writeUInt32LE(48000, 28); // بايت في الثانية
  head.writeUInt16LE(2, 32); // بايت في العيّنة
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([head, pcm]);
}

module.exports = { VOICES, EGYPTIAN, check, listen, speak, wav };
