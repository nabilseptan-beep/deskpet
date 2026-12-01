/* رسومات الكاركتر: كل شكل = { float, prop, base?, body }
   viewBox ثابت 240×300 والأرض عند y=291.
   كلاسات الحركة: leg-l / leg-r (المشي)، brow، eyes-open / eyes-closed،
   hide-sleep / only-sleep، hat، stm. */

// راس بيلي المشتركة بين كل الأشكال
const HEAD = (shine = true) => `
<ellipse cx="71" cy="98" rx="9" ry="13" fill="#D9A47E"/>
<ellipse cx="169" cy="98" rx="9" ry="13" fill="#D9A47E"/>
<path d="M70 90 C70 52 92 36 120 36 C148 36 170 52 170 90 C170 128 150 150 120 150 C90 150 70 128 70 90 Z" fill="#EABF9B"/>
<path d="M71 92 C69 70 76 54 90 45 C81 60 79 76 80 92 Z" fill="#5A4636" opacity="0.4"/>
<path d="M169 92 C171 70 164 54 150 45 C159 60 161 76 160 92 Z" fill="#5A4636" opacity="0.4"/>
${shine ? '<ellipse cx="100" cy="52" rx="14" ry="5" fill="#FFFFFF" opacity="0.4" transform="rotate(-18 100 52)"/>' : ''}
<path d="M70 92 C70 128 90 150 120 150 C150 150 170 128 170 92 L161 97 C160 107 154 113 146 114 C140 105 130 103 120 107 C110 103 100 105 94 114 C86 113 80 107 79 97 Z" fill="#1B1716"/>
<path class="mouth" d="M109 121 q11 6 22 -2" fill="none" stroke="#C98672" stroke-width="3.5" stroke-linecap="round"/>
<path class="only-happy" d="M105 118 q15 15 30 0 z" fill="#7A3B2E" stroke="#C98672" stroke-width="3" stroke-linejoin="round"/>
<path class="only-think" d="M113 123 h13" fill="none" stroke="#C98672" stroke-width="3.5" stroke-linecap="round"/>
<path class="only-oops" d="M107 123 q4.5 -6 9 0 q4.5 6 9 0 q4.5 -6 9 0" fill="none" stroke="#C98672" stroke-width="3.5" stroke-linecap="round"/>
<ellipse class="only-sleepy" cx="120" cy="123" rx="5.5" ry="6.5" fill="#7A3B2E" stroke="#C98672" stroke-width="2.5"/>
<path d="M112 139 l1 5 M124 141 l0 5 M131 138 l1 5" fill="none" stroke="#9AA0A8" stroke-width="1.5" stroke-linecap="round"/>
<ellipse cx="120" cy="98" rx="7" ry="5" fill="#D9A47E"/>
<g class="eyes-open">
<ellipse cx="100" cy="85" rx="6" ry="7" fill="#2A1B14"/>
<ellipse cx="140" cy="85" rx="6" ry="7" fill="#2A1B14"/>
<circle cx="102" cy="83" r="1.8" fill="#FFFFFF"/>
<circle cx="142" cy="83" r="1.8" fill="#FFFFFF"/>
</g>
<path class="eyes-closed" d="M93 86 q7 5 14 0 M133 86 q7 5 14 0" fill="none" stroke="#2A1B14" stroke-width="3" stroke-linecap="round"/>
<path class="only-happy" d="M93 88 q7 -9 14 0 M133 88 q7 -9 14 0" fill="none" stroke="#2A1B14" stroke-width="3.5" stroke-linecap="round"/>
<path class="only-sleepy" d="M92 76 h16 v9 h-16 z M132 76 h16 v9 h-16 z" fill="#EABF9B"/>
<path class="only-oops" d="M163 58 q6 9 0 14 q-6 -5 0 -14 z" fill="#6CB8F0" stroke="#FFFFFF" stroke-width="1"/>
<path d="M88 74 q12 -6 24 0" fill="none" stroke="#1B1716" stroke-width="6" stroke-linecap="round"/>
<path class="brow" d="M128 71 q12 -8 24 -1" fill="none" stroke="#1B1716" stroke-width="6" stroke-linecap="round"/>`;

const HIT3D = '<rect x="62" y="40" width="116" height="251" rx="48" fill="#000" fill-opacity="0"/>';

const TORSO ='M68 172 C68 154 88 146 120 146 C152 146 172 154 172 172 L174 214 C174 222 168 228 160 228 L80 228 C72 228 66 222 66 214 Z';

const SKINS = {
  casual: {
    prop: 'desk',
    body: `
<g class="leg-l">
<rect x="84" y="218" width="32" height="60" rx="11" fill="#4E7FC4"/>
<ellipse cx="100" cy="246" rx="7" ry="13" fill="#86ADE3" opacity="0.7"/>
<rect x="74" y="272" width="46" height="19" rx="9" fill="#F4F5F7" stroke="#22252E" stroke-width="2.5"/>
<rect x="74" y="281" width="15" height="10" rx="5" fill="#22252E"/>
</g>
<g class="leg-r">
<rect x="124" y="218" width="32" height="60" rx="11" fill="#4E7FC4"/>
<ellipse cx="140" cy="246" rx="7" ry="13" fill="#86ADE3" opacity="0.7"/>
<rect x="120" y="272" width="46" height="19" rx="9" fill="#F4F5F7" stroke="#22252E" stroke-width="2.5"/>
<rect x="151" y="281" width="15" height="10" rx="5" fill="#22252E"/>
</g>
<ellipse cx="120" cy="150" rx="54" ry="18" fill="#161D38"/>
<path d="${TORSO}" fill="#232C52"/>
<path d="M94 198 L146 198 L152 220 L88 220 Z" fill="#1A2242" stroke="#1A2242" stroke-width="4" stroke-linejoin="round"/>
<circle cx="142" cy="176" r="4" fill="#E5262D"/>
<path d="M112 152 L110 174 M128 152 L130 174" fill="none" stroke="#E9ECF5" stroke-width="2.5" stroke-linecap="round"/>
<path d="M166 166 L176 206" fill="none" stroke="#232C52" stroke-width="22" stroke-linecap="round"/>
<circle cx="178" cy="217" r="10" fill="#EABF9B"/>
<rect x="167" y="201" width="22" height="8" rx="3" fill="#11141B"/>
<path d="M76 166 L66 198 L56 190" fill="none" stroke="#232C52" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M40 158 L64 158 L60 190 L44 190 Z" fill="#FFFFFF" stroke="#C9CED9" stroke-width="1.5" stroke-linejoin="round"/>
<rect x="38" y="153" width="28" height="6" rx="3" fill="#DDE1EA"/>
<path d="M42 168 L62 168 L61 180 L43 180 Z" fill="#B5835A"/>
<circle cx="53" cy="188" r="9" fill="#EABF9B"/>
<path class="stm hide-sleep" d="M52 148 q-4 -6 0 -11 q4 -5 0 -11" fill="none" stroke="#8A93A6" stroke-width="2.5" stroke-linecap="round"/>
${HEAD()}
<path class="only-sleep" d="M64 100 C58 40 96 24 120 24 C144 24 182 40 176 100 C170 72 150 54 120 54 C90 54 70 72 64 100 Z" fill="#232C52"/>`,
  },

  fedora: {
    prop: 'desk',
    body: `
<g class="leg-l">
<rect x="90" y="244" width="22" height="36" rx="9" fill="#EABF9B"/>
<rect x="82" y="216" width="36" height="38" rx="10" fill="#3B4156"/>
<rect x="76" y="272" width="44" height="19" rx="9" fill="#22252E"/>
<rect x="78" y="285" width="40" height="5" rx="2.5" fill="#F4F5F7"/>
</g>
<g class="leg-r">
<rect x="128" y="244" width="22" height="36" rx="9" fill="#EABF9B"/>
<rect x="122" y="216" width="36" height="38" rx="10" fill="#3B4156"/>
<rect x="120" y="272" width="44" height="19" rx="9" fill="#22252E"/>
<rect x="122" y="285" width="40" height="5" rx="2.5" fill="#F4F5F7"/>
</g>
<path d="${TORSO}" fill="#1F2A4A"/>
<path d="M120 168 L120 228" fill="none" stroke="#131B36" stroke-width="2"/>
<circle cx="120" cy="184" r="2.2" fill="#0C1226"/>
<circle cx="120" cy="200" r="2.2" fill="#0C1226"/>
<circle cx="120" cy="216" r="2.2" fill="#0C1226"/>
<path d="M100 150 L120 170 L95 173 Z" fill="#2B3966"/>
<path d="M140 150 L120 170 L145 173 Z" fill="#2B3966"/>
<rect x="134" y="186" width="18" height="16" rx="2" fill="none" stroke="#131B36" stroke-width="2"/>
<path d="M65 190 L62 212" fill="none" stroke="#EABF9B" stroke-width="16" stroke-linecap="round"/>
<path d="M74 166 L66 186" fill="none" stroke="#1F2A4A" stroke-width="24" stroke-linecap="round"/>
<rect x="52" y="202" width="20" height="8" rx="3" fill="#11141B"/>
<path d="M53 206 H71" fill="none" stroke="#B5483F" stroke-width="2"/>
<path d="M178 190 L186 174" fill="none" stroke="#EABF9B" stroke-width="16" stroke-linecap="round"/>
<path d="M166 166 L176 186" fill="none" stroke="#1F2A4A" stroke-width="24" stroke-linecap="round"/>
<path d="M178 146 L198 146 L195 172 L181 172 Z" fill="#DFF4F1" stroke="#8CC5BC" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M179.5 156 L196.5 156 L195 171 L181 171 Z" fill="#B8651B" opacity="0.9"/>
<circle cx="188" cy="174" r="9" fill="#EABF9B"/>
${HEAD(false)}
<g class="hat">
<ellipse cx="120" cy="52" rx="64" ry="9" fill="#3F5F8F"/>
<path d="M80 50 C80 18 98 8 120 10 C142 8 160 18 160 50 Z" fill="#4A6FA5"/>
<path d="M80 40 L160 40 L160 50 L80 50 Z" fill="#1E2A44"/>
<path d="M80 43 H160" fill="none" stroke="#E9ECF5" stroke-width="1.5"/>
<path d="M80 46.5 H160" fill="none" stroke="#B5483F" stroke-width="1.5"/>
<path d="M104 14 q16 9 32 0" fill="none" stroke="#3A5886" stroke-width="3" stroke-linecap="round"/>
</g>`,
  },

  boss: {
    prop: 'desk',
    body: `
<g class="leg-l">
<rect x="84" y="218" width="32" height="60" rx="10" fill="#2B2F3A"/>
<rect x="76" y="274" width="44" height="17" rx="8" fill="#14161C"/>
</g>
<g class="leg-r">
<rect x="124" y="218" width="32" height="60" rx="10" fill="#2B2F3A"/>
<rect x="120" y="274" width="44" height="17" rx="8" fill="#14161C"/>
</g>
<path d="${TORSO}" fill="#343946"/>
<path d="M104 148 L136 148 L120 192 Z" fill="#FFFFFF"/>
<path d="M120 152 l-6 7 l6 28 l6 -28 z" fill="#C0392B"/>
<path d="M104 148 L92 152 L112 196 L120 192 Z" fill="#454B5B"/>
<path d="M136 148 L148 152 L128 196 L120 192 Z" fill="#454B5B"/>
<path d="M120 192 L120 228" fill="none" stroke="#23262F" stroke-width="2"/>
<circle cx="120" cy="208" r="2.5" fill="#14161C"/>
<path d="M141 180 l11 0 l-2 -7 l-4 3 l-3 -3 z" fill="#FFFFFF"/>
<path d="M74 166 L64 198 L80 214" fill="none" stroke="#343946" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M166 166 L180 194 L190 172" fill="none" stroke="#343946" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="183" y="124" width="22" height="40" rx="5" fill="#11141B" transform="rotate(8 194 144)"/>
<rect x="186" y="128" width="9" height="9" rx="2.5" fill="#2F333D" transform="rotate(8 194 144)"/>
<circle cx="194" cy="149" r="6" fill="none" stroke="#E9ECF5" stroke-width="1.5"/>
<circle cx="192" cy="165" r="10" fill="#EABF9B"/>
${HEAD()}`,
  },

  genie: {
    float: true,
    prop: 'holo',
    base: `
<rect x="116" y="284" width="36" height="7" rx="3.5" fill="#B9861C"/>
<path d="M98 274 C98 262 162 262 170 274 C166 289 108 291 98 274 Z" fill="#E3A82B"/>
<path d="M102 272 C90 268 80 264 70 258 L66 265 C78 272 90 279 100 281 Z" fill="#E3A82B"/>
<path d="M168 272 q18 -8 8 -22 q-9 -6 -12 6" fill="none" stroke="#E3A82B" stroke-width="5" stroke-linecap="round"/>
<circle cx="134" cy="263" r="5" fill="#B9861C"/>
<path d="M112 271 q22 -8 44 0" fill="none" stroke="#F6D271" stroke-width="3" stroke-linecap="round"/>
<g class="hide-sleep">
<path d="M90 200 C84 226 80 246 68 262 C96 260 152 250 150 200 Z" fill="#9B8CFF"/>
<path d="M104 218 C104 236 96 248 84 256" fill="none" stroke="#D6CEFF" stroke-width="3" stroke-linecap="round"/>
<path d="M128 216 C130 232 120 244 106 252" fill="none" stroke="#7E6CF0" stroke-width="3" stroke-linecap="round"/>
<path class="stm" d="M38 118 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3 z" fill="#E3A82B"/>
<path class="stm" style="animation-delay: 0.8s" d="M206 150 l2.5 6 l6 2.5 l-6 2.5 l-2.5 6 l-2.5 -6 l-6 -2.5 l6 -2.5 z" fill="#E3A82B"/>
<path class="stm" style="animation-delay: 1.6s" d="M198 56 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 z" fill="#7E6CF0"/>
</g>`,
    body: `
<g class="hide-sleep">
<path d="M68 172 C68 154 88 146 120 146 C152 146 172 154 172 172 L170 204 C170 212 164 218 156 218 L84 218 C76 218 70 212 70 204 Z" fill="#F6A77C"/>
<path d="M68 172 C68 158 80 150 98 147 L106 218 L84 218 C76 218 70 212 70 204 Z" fill="#5B3FD9"/>
<path d="M172 172 C172 158 160 150 142 147 L134 218 L156 218 C164 218 170 212 170 204 Z" fill="#5B3FD9"/>
<rect x="70" y="206" width="100" height="12" rx="6" fill="#E3A82B"/>
<path d="M74 168 L68 190" fill="none" stroke="#F6A77C" stroke-width="22" stroke-linecap="round"/>
<path d="M68 192 L126 198" fill="none" stroke="#D9A47E" stroke-width="16" stroke-linecap="round"/>
<path d="M166 168 L172 188" fill="none" stroke="#F6A77C" stroke-width="22" stroke-linecap="round"/>
<path d="M172 190 L114 186" fill="none" stroke="#EABF9B" stroke-width="16" stroke-linecap="round"/>
${HEAD()}
</g>`,
  },

  mini: {
    prop: 'laptop',
    body: `
<g class="leg-l">
<rect x="96" y="250" width="20" height="30" rx="8" fill="#4E7FC4"/>
<rect x="82" y="273" width="36" height="18" rx="9" fill="#F4F5F7" stroke="#22252E" stroke-width="2.5"/>
</g>
<g class="leg-r">
<rect x="124" y="250" width="20" height="30" rx="8" fill="#4E7FC4"/>
<rect x="122" y="273" width="36" height="18" rx="9" fill="#F4F5F7" stroke="#22252E" stroke-width="2.5"/>
</g>
<g transform="translate(-72 22) scale(1.6)">${HEAD()}</g>
<g class="hide-sleep">
<rect x="196" y="202" width="24" height="40" rx="5" fill="#11141B" transform="rotate(10 208 222)"/>
<circle cx="208" cy="218" r="6" fill="none" stroke="#E9ECF5" stroke-width="1.5"/>
<circle cx="206" cy="242" r="12" fill="#EABF9B"/>
<circle cx="34" cy="240" r="12" fill="#EABF9B"/>
</g>`,
  },

  // المجسمات الـ3D بتترسم في pet3d.js من assets/<id>.glb؛ هنا بس مساحة شفافة بتستقبل الكليك.
  // float = بيعوم، cross = مربّع إيديه، rigid = مجسم من غير عضم (بيتنطط)، height = طوله
  '3d-casual': { is3d: true, prop: 'desk', body: HIT3D },
  '3d-fedora': { is3d: true, prop: 'desk', body: HIT3D },
  '3d-boss': { is3d: true, prop: 'desk', body: HIT3D },
  '3d-genie': { is3d: true, float: true, cross: true, prop: 'holo', body: HIT3D },
  '3d-mini': { is3d: true, rigid: true, height: 210, prop: 'laptop', body: HIT3D },
  '3d-astro': { is3d: true, float: true, prop: 'holo', body: HIT3D },
  '3d-zeus': { is3d: true, prop: 'desk', body: HIT3D },
  '3d-thor': { is3d: true, prop: 'desk', body: HIT3D },
  '3d-pajama': { is3d: true, prop: 'desk', body: HIT3D },

  astro: {
    float: true,
    prop: 'holo',
    body: `
<g transform="rotate(-8 120 160)">
<path d="M168 204 C200 212 208 250 238 258" fill="none" stroke="#8A93A6" stroke-width="3" stroke-linecap="round"/>
<rect x="72" y="158" width="96" height="62" rx="14" fill="#AEB7C8"/>
<path d="M104 222 L96 256" fill="none" stroke="#F4F5F7" stroke-width="24" stroke-linecap="round"/>
<path d="M136 222 L150 252" fill="none" stroke="#F4F5F7" stroke-width="24" stroke-linecap="round"/>
<ellipse cx="94" cy="266" rx="16" ry="10" fill="#AEB7C8"/>
<ellipse cx="154" cy="262" rx="16" ry="10" fill="#AEB7C8"/>
<path d="M86 172 L58 152" fill="none" stroke="#F4F5F7" stroke-width="22" stroke-linecap="round"/>
<path d="M154 172 L184 188" fill="none" stroke="#F4F5F7" stroke-width="22" stroke-linecap="round"/>
<circle cx="52" cy="147" r="12" fill="#AEB7C8"/>
<circle cx="191" cy="192" r="12" fill="#AEB7C8"/>
<rect x="82" y="156" width="76" height="72" rx="24" fill="#F4F5F7"/>
<rect x="100" y="178" width="40" height="22" rx="5" fill="#232C52"/>
<circle cx="110" cy="189" r="3.2" fill="#E5262D"/>
<circle cx="120" cy="189" r="3.2" fill="#F6D271"/>
<circle cx="130" cy="189" r="3.2" fill="#4ADE80"/>
<path d="M94 212 H146" fill="none" stroke="#C9CED9" stroke-width="3" stroke-linecap="round"/>
<circle cx="120" cy="98" r="62" fill="#CFE8FF" opacity="0.22"/>
<g transform="translate(24 24) scale(0.8)">${HEAD(false)}</g>
<circle cx="120" cy="98" r="62" fill="none" stroke="#E9ECF5" stroke-width="7"/>
<path d="M76 72 A52 52 0 0 1 102 50" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
<rect x="90" y="152" width="60" height="13" rx="6.5" fill="#AEB7C8"/>
</g>`,
  },
};

// حاجات الشغل: مكتب للأشكال الواقفة، لابتوب صغير لراس بيلي، وشاشة هولوجرام للي بيعوموا
const PROPS = `
<g class="prop prop-desk">
<rect x="30" y="222" width="180" height="69" fill="#C9CFDB"/>
<rect x="14" y="212" width="212" height="12" rx="6" fill="#AEB7C8"/>
<rect x="150" y="170" width="58" height="40" rx="5" fill="#151924"/>
<circle class="blink" cx="179" cy="190" r="5" fill="#7DE8FF"/>
<rect x="140" y="206" width="78" height="7" rx="3.5" fill="#151924"/>
</g>
<g class="prop prop-laptop">
<path d="M82 284 L90 244 L150 244 L158 284 Z" fill="#2A2F3A"/>
<circle class="blink" cx="120" cy="264" r="5" fill="#7DE8FF"/>
<rect x="70" y="282" width="100" height="9" rx="4.5" fill="#151924"/>
</g>
<g class="prop prop-holo">
<rect x="132" y="170" width="92" height="58" rx="8" fill="#7DE8FF" opacity="0.3"/>
<rect x="132" y="170" width="92" height="58" rx="8" fill="none" stroke="#7DE8FF" stroke-width="2"/>
<path class="blink" d="M144 186 H200 M144 199 H212 M144 212 H186" fill="none" stroke="#E6FDFF" stroke-width="4" stroke-linecap="round"/>
</g>`;

// حاجة صغيرة بتقف جنبه في المناسبات (pet.js بيرسمها في #occasion)
const OCCASIONS = {
  // فانوس رمضان
  lantern: '<svg viewBox="0 0 46 76" xmlns="http://www.w3.org/2000/svg"><path d="M23 2 v8" stroke="#8A6A1C" stroke-width="2"/><circle cx="23" cy="4" r="3" fill="none" stroke="#C9971F" stroke-width="2"/><path d="M14 18 L23 9 L32 18 Z" fill="#C9971F"/><rect x="11" y="18" width="24" height="5" rx="2" fill="#E0B13A"/><path d="M12 23 L8 52 L38 52 L34 23 Z" fill="#FFD76A"/><path d="M12 23 L8 52 M34 23 L38 52 M23 23 V52 M17.5 23 L15.5 52 M28.5 23 L30.5 52" stroke="#C9971F" stroke-width="1.6" fill="none"/><path d="M10 37 H36" stroke="#C9971F" stroke-width="1.6"/><ellipse cx="23" cy="40" rx="5" ry="8" fill="#FF9B2F" opacity="0.85"/><rect x="7" y="52" width="32" height="5" rx="2" fill="#E0B13A"/><path d="M12 57 L16 68 H30 L34 57 Z" fill="#C9971F"/><rect x="13" y="68" width="20" height="4" rx="2" fill="#8A6A1C"/></svg>',
  // علم الإمارات على سارية (عيد الاتحاد)
  flag: '<svg viewBox="0 0 46 76" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="4" width="3" height="68" rx="1.5" fill="#8C8C8C"/><ellipse cx="7.5" cy="72" rx="7" ry="3" fill="#6E6E6E"/><rect x="9" y="6" width="34" height="8" fill="#00843D"/><rect x="9" y="14" width="34" height="8" fill="#FFFFFF"/><rect x="9" y="22" width="34" height="8" fill="#000000"/><rect x="9" y="6" width="9" height="24" fill="#EF3340"/></svg>',
  balloons: '🎈',
  party: '🎉',
};
