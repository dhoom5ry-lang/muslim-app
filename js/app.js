import { ic } from './icons.js';
import { T } from './i18n.js';
import { FRUIT, SECTIONS, OCCASIONS, QDUAS, DAILY, CITIES, METHODS, PRAYERS, HIJRI_MONTHS, SEASONS, TASBIH, GUIDES, SOURCES, JUZ_AR } from './content.js';
import { Coordinates, CalculationMethod, PrayerTimes, Madhab, Qibla } from '../vendor/adhan.esm.js';

/* ---------- الإعدادات ---------- */
const KEY = 'muslim.v1';
const DEF = { lang: 'ar', theme: 'auto', qs: 1, showAm: false, method: '', madhab: 'shafi', loc: null, saved: [], last: null, tasbih: 0, page: 1, reciter: 'ar_alafasy', ptrans: false };
let S;
try { S = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { S = { ...DEF }; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const t = k => (T[S.lang] && T[S.lang][k]) ?? T.ar[k] ?? k;
const L = o => (o && (o[S.lang] ?? o.ar)) || '';
const isAm = () => S.lang === 'am';
const nf = n => isAm() ? String(n) : Number(n).toLocaleString('ar-SA');
const ayatW = n => isAm() ? t('ayat') : (n >= 3 && n <= 10 ? 'آيات' : 'آية');
const fwd = () => isAm() ? 'chevron-right' : 'chevron-left';
const backIc = () => isAm() ? 'chevron-left' : 'chevron-right';
const tile = (fruit, icon, cls = '') => { const f = FRUIT[fruit] || FRUIT.olive; return `<span class="tile ${cls}" style="background:linear-gradient(145deg,${f[0]},${f[1]});--tsh:${f[1]}55">${ic(icon)}</span>`; };

/* ---------- المظهر واللغة ---------- */
const mq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const dark = S.theme === 'dark' || (S.theme === 'auto' && mq.matches);
  document.documentElement.classList.toggle('dk', dark);
  document.querySelectorAll('meta[name=theme-color]').forEach(m => m.setAttribute('content', dark ? '#050603' : '#FBFAF7'));
}
mq.addEventListener?.('change', applyTheme);
function applyLang() {
  const h = document.documentElement;
  h.lang = S.lang; h.dir = isAm() ? 'ltr' : 'rtl';
  document.title = t('app');
  h.style.setProperty('--qs', S.qs);
}

/* ---------- البيانات ---------- */
const cache = {};
const load = name => cache[name] ||= fetch(`data/${name}.json`).then(r => { if (!r.ok) throw new Error(name); return r.json(); });
let HISN = null, HMAP = {};
const hisn = async () => { if (!HISN) { HISN = await load('hisn'); HISN.forEach(c => HMAP[c.id] = c); } return HISN; };

/* ---------- أدوات عربية ---------- */
const DIAC = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640]/g;
function normAr(s) {
  return String(s || '').replace(DIAC, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '')
    .replace(/[^\u0621-\u064A ]/g, ' ').replace(/\s+/g, ' ').trim();
}
const hasAr = s => /[\u0600-\u06FF]/.test(s);
const hasEth = s => /[\u1200-\u139F\u2D80-\u2DDF]/.test(s);
const duaText = s => String(s).replace(/\(\(/g, '«').replace(/\)\)/g, '»');

/* ---------- عناصر مشتركة ---------- */
function top(title, back = true, extra = '') {
  return `<header class="top gl">${back ? `<button class="ib" data-back aria-label="${t('back')}">${ic(backIc())}</button>` : ''}<h1>${esc(title)}</h1>${extra}</header>`;
}
let toastT;
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 1600); }
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast(t('copied')); }
  catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast(t('copied')); } catch {} ta.remove(); }
}
const isSaved = k => S.saved.includes(k);
function toggleSave(k, btn) {
  if (isSaved(k)) S.saved = S.saved.filter(x => x !== k); else S.saved.unshift(k);
  save(); if (btn) btn.setAttribute('aria-pressed', isSaved(k)); toast(isSaved(k) ? t('saved') : '✓');
}
function tabs(active) {
  const items = [['', 'home', 'home'], ['quran', 'book-open', 'quran'], ['prayer', 'clock', 'prayer'], ['adhkar', 'sparkles', 'adhkar'], ['settings', 'settings', 'settings']];
  $('#tabs').innerHTML = items.map(([h, i, k]) => `<a href="#${h}" ${active === k ? 'aria-current="page"' : ''}>${ic(i)}<span>${t(k)}</span></a>`).join('');
  $('#tabs').setAttribute('aria-label', t('home'));
}

/* ---------- الموقع وأوقات الصلاة ---------- */
const deviceTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
function methodFor() {
  const m = S.method || (S.loc && S.loc.m) || 'UmmAlQura';
  return (CalculationMethod[m] || CalculationMethod.UmmAlQura)();
}
function hijriParts(d, tz) {
  for (const cal of ['islamic-umalqura', 'islamic']) {
    try {
      const p = new Intl.DateTimeFormat('en-u-ca-' + cal, { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: tz || undefined }).formatToParts(d);
      const g = k => parseInt(p.find(x => x.type === k)?.value, 10);
      const y = g('year') || parseInt(p.find(x => x.type === 'relatedYear')?.value, 10);
      if (g('day') && g('month')) return { d: g('day'), m: g('month'), y };
    } catch {}
  }
  return null;
}
function hijriStr(d = new Date()) {
  const h = hijriParts(d); if (!h) return '';
  return isAm() ? `${h.d} ${HIJRI_MONTHS.am[h.m - 1]} ${h.y}` : `${nf(h.d)} ${HIJRI_MONTHS.ar[h.m - 1]} ${nf(h.y)} هـ`;
}
function gregStr(d = new Date()) {
  try {
    if (isAm()) { const f = o => d.toLocaleDateString('am-ET', o); return `${f({ weekday: 'long' })}፣ ${d.getDate()} ${f({ month: 'long' })} ${d.getFullYear()}`; }
    return d.toLocaleDateString('ar-SA-u-ca-gregory', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  } catch { return d.toDateString(); }
}
function times(date = new Date()) {
  if (!S.loc) return null;
  const p = methodFor();
  p.madhab = S.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  const pt = new PrayerTimes(new Coordinates(S.loc.lat, S.loc.lng), date, p);
  const r = { fajr: pt.fajr, sunrise: pt.sunrise, dhuhr: pt.dhuhr, asr: pt.asr, maghrib: pt.maghrib, isha: pt.isha };
  const m = S.method || S.loc.m;
  const h = hijriParts(date, S.loc.tz);
  r.ram = false;
  if ((m || 'UmmAlQura') === 'UmmAlQura' && h && h.m === 9) { r.isha = new Date(r.isha.getTime() + 30 * 60000); r.ram = true; }
  return r;
}
const fmtTime = d => { try { return d.toLocaleTimeString(isAm() ? 'am-ET' : 'ar-SA', { hour: 'numeric', minute: '2-digit', timeZone: (S.loc && S.loc.tz) || undefined }); } catch { return d.toLocaleTimeString(); } };
function nextPrayer() {
  const now = new Date(); const tt = times(now); if (!tt) return null;
  for (const p of PRAYERS) if (p.id !== 'sunrise' && tt[p.id] > now) return { p, at: tt[p.id], tt };
  const tm = times(new Date(now.getTime() + 86400000));
  return { p: PRAYERS[0], at: tm.fajr, tt };
}
function cd(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  const p = n => String(n).padStart(2, '0');
  const str = `${h}:${p(m)}:${p(x)}`;
  return isAm() ? str : str.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
}
function locName() {
  if (!S.loc) return '';
  if (S.loc.city) { const c = CITIES.find(x => x.id === S.loc.city); if (c) return L(c); }
  return t('myLoc');
}
function locate(btn) {
  if (!navigator.geolocation) { toast(t('locFail')); return; }
  if (btn) btn.textContent = t('locating');
  navigator.geolocation.getCurrentPosition(pos => {
    const lat = +pos.coords.latitude.toFixed(4), lng = +pos.coords.longitude.toFixed(4);
    const tz = deviceTz();
    S.loc = { lat, lng, tz, m: /Riyadh|Aden|Kuwait|Qatar|Bahrain/.test(tz) ? 'UmmAlQura' : 'MuslimWorldLeague' };
    save(); route();
  }, () => { toast(t('locFail')); if (btn) btn.textContent = t('useLoc'); }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
}
function setCity(id) { const c = CITIES.find(x => x.id === id); if (!c) return; S.loc = { lat: c.lat, lng: c.lng, tz: c.tz, m: c.m, city: c.id }; save(); route(); }
const cityOptions = () => `<option value="">${t('pickCity')}</option>` + CITIES.map(c => `<option value="${c.id}" ${S.loc?.city === c.id ? 'selected' : ''}>${esc(L(c))}</option>`).join('');
const framed = (() => { try { return window.self !== window.top; } catch { return true; } })();
function locPicker() {
  return `<div class="field">${framed ? '' : `<button class="btn" data-locate>${ic('locate')}<span>${t('useLoc')}</span></button><label for="city">${t('cityOr')}</label>`}
  <select id="city" class="inp" data-city>${cityOptions()}</select>
  <details style="margin-top:6px"><summary class="mut sm" style="cursor:pointer">${t('manual')}</summary>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><input class="inp" id="mlat" inputmode="decimal" placeholder="${t('lat')}" dir="ltr" value="${S.loc && !S.loc.city ? S.loc.lat : ''}"><input class="inp" id="mlng" inputmode="decimal" placeholder="${t('lng')}" dir="ltr" value="${S.loc && !S.loc.city ? S.loc.lng : ''}"></div>
    <button class="btn gh" data-manual style="margin-top:8px">${t('save')}</button></details></div>`;
}

/* ---------- الشاشة الرئيسية ---------- */
let tick;
async function vHome() {
  tabs('home');
  await hisn();
  const np = nextPrayer();
  const hero = np ? `<a href="#prayer" class="hero gl" style="display:block">
      <div class="nm">${t('next')}</div>
      <div class="pt">${esc(L(np.p))}</div>
      <div class="cd">${esc(fmtTime(np.at))} · ${t('remaining')} <b id="cdn">${cd(np.at - new Date())}</b></div>
      <div class="loc">${ic('map-pin')}<span>${esc(locName())}</span></div>
      <span class="moon">${tile('olive', np.p.icon)}</span>
      <div class="row">${PRAYERS.map(p => `<div class="gl ${p.id === np.p.id ? 'on' : ''}">${esc(L(p))}<b>${esc(fmtTime(np.tt[p.id]).replace(/\s?(ص|م|AM|PM|ጥዋት|ከሰዓት)\s?/g, ''))}</b></div>`).join('')}</div>
    </a>` : `<div class="hero gl"><div class="pt" style="font-size:26px">${t('prayer')}</div><p class="mut">${t('noLocYet')}</p>${locPicker()}</div>`;
  const dv = DAILY[Math.floor(Date.now() / 86400000) % DAILY.length];
  app.innerHTML = `
    <div class="hello"><div><b>${t('salam')}</b><div class="dt">${esc(hijriStr())} · ${esc(gregStr())}</div></div>${tile('olive', 'moon-star')}</div>
    ${hero}
    <button class="sbar gl" data-go="search">${ic('search')}<span>${t('search')}</span></button>
    <h2 class="sec">${t('occasions')}</h2>
    <div class="occ">${OCCASIONS.map(o => `<a class="gl" href="#c-${o.c}">${tile(o.f, o.icon, 'sm')}<span>${esc(L(o))}</span></a>`).join('')}</div>
    <h2 class="sec">${t('sections')}<span class="mut sm">${nf(SECTIONS.length)}</span></h2>
    <div class="grid">${SECTIONS.map(s => `<a class="card gl" href="#${s.id}">${tile(s.c, s.icon)}<b>${esc(L(s))}</b></a>`).join('')}</div>
    <h2 class="sec">${t('verseDay')}</h2>
    <div class="vd gl" id="vd"><div class="skel"></div></div>`;
  clearInterval(tick);
  if (np) tick = setInterval(() => { const el = $('#cdn'); if (!el) return clearInterval(tick); const ms = np.at - new Date(); if (ms <= 0) { clearInterval(tick); route(); } else el.textContent = cd(ms); }, 1000);
  Promise.all([load('quran'), load('quran-am')]).then(([Q, QA]) => {
    const el = $('#vd'); if (!el) return;
    const [s, a] = dv;
    el.innerHTML = `<div class="qt">${esc(Q[s - 1].v[a - 1])}</div>${isAm() || S.showAm ? `<div class="amt" style="margin-top:8px">${esc(QA[s - 1][a - 1])}</div>` : ''}
      <div class="lk"><a href="#s-${s}-${a}">${ic('book-open')}${t('surah')} ${esc(isAm() ? Q[s - 1].tr : Q[s - 1].ar)} · ${nf(a)}</a></div>`;
  }).catch(() => {});
}

/* ---------- القرآن ---------- */
async function vQuran() {
  tabs('quran');
  app.innerHTML = top(t('quran'), false) + `<div class="skel"></div><div class="skel"></div>`;
  const Q = await load('quran');
  const last = S.last && Q[S.last.s - 1];
  app.innerHTML = top(t('quran'), false) + `
    <div class="seg" style="margin-bottom:12px"><a class="btn" href="#p-${S.page || 1}" style="flex:1">${ic('book-open')}<span>${t('mushaf')}</span></a><a class="btn gh" href="#reciters" style="flex:1">${ic('headphones')}<span>${t('reciters')}</span></a></div>
    ${last ? `<a class="li gl" style="margin-bottom:12px" href="${S.last.p ? '#p-' + S.last.p : `#s-${S.last.s}-${S.last.a}`}">${tile('grape', 'bookmark', 'sm')}<span class="tx"><b>${t('continueReading')}</b><span>${t('surah')} ${esc(isAm() ? last.tr : last.ar)} · ${t('ayah')} ${nf(S.last.a)}</span></span>${ic(fwd(), 'ch')}</a>` : ''}
    <input class="inp" id="sf" placeholder="${t('filterSurah')}" autocomplete="off" style="margin-bottom:12px">
    <div class="list gl" id="sl"></div>`;
  const draw = q => {
    const n = normAr(q).toLowerCase(), raw = q.trim().toLowerCase();
    $('#sl').innerHTML = Q.filter(s => !raw || normAr(s.ar).includes(n) || s.tr.toLowerCase().includes(raw) || String(s.n) === raw).map(s => `
      <a class="li" href="#m-${s.n}"><span class="num">${nf(s.n)}</span><span class="tx"><b>${isAm() ? esc(s.tr) + ` <span style="font-family:var(--fq);font-size:18px">${esc(s.ar)}</span>` : 'سورة ' + esc(s.ar)}</b><span>${s.t === 'm' ? t('meccan') : t('medinan')} · ${nf(s.v.length)} ${ayatW(s.v.length)}</span></span>${ic(fwd(), 'ch')}</a>`).join('') || `<div class="empty">${t('noResults')}</div>`;
  };
  draw('');
  $('#sf').addEventListener('input', e => draw(e.target.value));
}
async function vSurah(n, focus) {
  tabs('quran');
  app.innerHTML = top('…') + `<div class="skel"></div><div class="skel"></div><div class="skel"></div>`;
  const [Q, QA] = await Promise.all([load('quran'), (isAm() || S.showAm) ? load('quran-am') : Promise.resolve(null)]);
  const s = Q[n - 1]; if (!s) return vNotFound();
  const showAm = !!QA;
  const title = isAm() ? `${s.tr}` : `سورة ${s.ar}`;
  const bs = n !== 1 && n !== 9;
  await pagesData();
  app.innerHTML = top(title, true, `<a class="ib" href="#quran" aria-label="${t('quran')}">${ic('list')}</a>`) + `
    <div class="seg" style="margin-bottom:12px"><button data-go="p-${pageOf(n, focus || 1)}" aria-pressed="false">${ic('book-open')} ${t('mushaf')}</button><button aria-pressed="true">${ic('book-text')} ${t('transView')}</button></div>
    <button class="btn" data-play-surah="${n}" style="width:100%;margin-bottom:12px">${ic('play')}<span>${t('listenSurah')}</span></button>
    <div class="sh gl"><div class="ar">${esc(s.ar)}</div><div class="mut sm">${s.t === 'm' ? t('meccan') : t('medinan')} · ${nf(s.v.length)} ${ayatW(s.v.length)}</div>
      ${bs ? `<div class="bs">${esc(Q[0].v[0])}</div>${showAm ? `<div class="amt" style="text-align:center">${esc(QA[0][0])}</div>` : ''}` : ''}</div>
    <div id="vv">${s.v.map((v, i) => {
      const k = `a:${n}:${i + 1}`;
      return `<article class="ay gl" id="a${i + 1}" data-a="${i + 1}">
        <div class="hd"><span class="num">${nf(i + 1)}</span><span class="sp"></span>
          <button class="mini" data-play-from="${n}-${i + 1}" aria-label="${t('play')}">${ic('play')}</button>
          <button class="mini" data-copy-a="${i + 1}" aria-label="${t('copy')}">${ic('copy')}</button>
          <button class="mini" data-save="${k}" aria-pressed="${isSaved(k)}" aria-label="${t('save')}">${ic('bookmark')}</button></div>
        <div class="qt">${esc(v)} <span style="font-family:Amiri">﴿${nf(i + 1)}﴾</span></div>
        ${showAm ? `<div class="amt">${esc(QA[n - 1][i])}</div>` : ''}</article>`;
    }).join('')}</div>
    <div class="lk" style="justify-content:center;margin-top:14px">
      ${n > 1 ? `<a href="#s-${n - 1}">${ic(backIc())}${esc(isAm() ? Q[n - 2].tr : Q[n - 2].ar)}</a>` : ''}
      ${n < 114 ? `<a href="#s-${n + 1}">${esc(isAm() ? Q[n].tr : Q[n].ar)}${ic(fwd())}</a>` : ''}</div>`;
  $('#vv').addEventListener('click', e => {
    const c = e.target.closest('[data-copy-a]');
    if (c) { const a = +c.dataset.copyA; copy(`${s.v[a - 1]} ﴿${a}﴾\n${showAm ? QA[n - 1][a - 1] + '\n' : ''}— ${isAm() ? s.tr : 'سورة ' + s.ar} ${a}`); }
  });
  // آخر قراءة
  const io = new IntersectionObserver(es => { es.forEach(en => { if (en.isIntersecting) { S.last = { s: n, a: +en.target.dataset.a }; save(); } }); }, { threshold: .6 });
  document.querySelectorAll('.ay').forEach(el => io.observe(el));
  if (focus) { const el = $('#a' + focus); if (el) { el.classList.add('hl'); setTimeout(() => el.scrollIntoView({ block: 'center' }), 50); } }
  else window.scrollTo(0, 0);
}


/* ---------- المصحف (صفحات مصحف المدينة) ---------- */
let PAGES = null;
const pagesData = async () => PAGES ||= await load('pages');
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1];
function pageOf(s, a) { let lo = 0, hi = PAGES.length - 1, r = 0; while (lo <= hi) { const m = (lo + hi) >> 1; if (cmp(PAGES[m], [s, a]) <= 0) { r = m; lo = m + 1; } else hi = m - 1; } return r + 1; }
function pageVerses(p, Q) {
  const [s0, a0] = PAGES[p - 1], end = p < 604 ? PAGES[p] : [115, 1], out = [];
  let s = s0, a = a0;
  while (cmp([s, a], end) < 0) { out.push([s, a]); a++; if (a > Q[s - 1].v.length) { s++; a = 1; if (s > 114) break; } }
  return out;
}
const juzName = j => isAm() ? `${t('juz')} ${j}` : `الجزء ${JUZ_AR[j - 1]}`;
async function vMushaf(p) {
  tabs('quran');
  const [Q] = await Promise.all([load('quran'), pagesData()]);
  p = Math.min(604, Math.max(1, p | 0 || 1));
  S.page = p; S.last = { s: PAGES[p - 1][0], a: PAGES[p - 1][1], p }; save();
  const [s0, , j] = PAGES[p - 1];
  const sur = Q[s0 - 1];
  const needT = S.ptrans;
  app.innerHTML = top(isAm() ? `${sur.tr} · ${t('goPage')} ${p}` : `سورة ${sur.ar}`, true, `<a class="ib" href="#quran" aria-label="${t('quran')}">${ic('list')}</a>`) + `
    <div class="seg" style="margin-bottom:12px"><button aria-pressed="true">${ic('book-open')} ${t('mushaf')}</button><button data-go="s-${s0}-${PAGES[p - 1][1]}" aria-pressed="false">${ic('book-text')} ${t('transView')}</button></div>
    <div class="mp" id="mp">
      <div class="mp-in">
        <div class="mp-hd"><span>${esc(isAm() ? sur.tr : 'سُورَةُ ' + sur.ar)}</span><span>${esc(juzName(j))}</span></div>
        <div class="mp-tx"><div class="mp-cl"><img class="${p % 2 ? '' : 'lo'}" src="mushaf/b${Math.ceil(p / 2)}.webp" alt="${t('goPage')} ${p}" width="800" height="2588" decoding="async"></div></div>
        <div class="mp-ft"><span>${nf(p)}</span></div>
      </div>
    </div>
    <div class="mp-nav">
      <button class="btn gh" data-pg="${p + 1}" ${p >= 604 ? 'disabled' : ''}>${ic(isAm() ? 'chevron-left' : 'chevron-left')}<span>${t('nextP')}</span></button>
      <button class="btn" data-play-page="${p}">${ic('play')}<span>${t('playPage')}</span></button>
      <button class="btn gh" data-pg="${p - 1}" ${p <= 1 ? 'disabled' : ''}><span>${t('prevP')}</span>${ic('chevron-right')}</button>
    </div>
    <details class="blk gl" id="ptr" ${needT ? 'open' : ''}><summary style="cursor:pointer;font-size:17px">${isAm() || S.showAm ? t('pageAm') : t('pageTrans')}</summary><div id="ptrb"><div class="skel"></div></div></details>`;
  // preload neighbours
  [p - 1, p + 1].filter(x => x >= 1 && x <= 604 && Math.ceil(x / 2) !== Math.ceil(p / 2)).forEach(x => { const im = new Image(); im.src = `mushaf/b${Math.ceil(x / 2)}.webp`; });
  const fill = async () => {
    const vs = pageVerses(p, Q);
    const useAm = isAm() || S.showAm;
    const TR = await load(useAm ? 'quran-am' : 'tafsir-ar');
    const el = $('#ptrb'); if (!el) return;
    el.innerHTML = vs.map(([s, a]) => `<div class="pv" data-s="${s}" data-a="${a}"><div class="pvh"><span class="num">${nf(a)}</span><span class="mut sm">${esc(isAm() ? Q[s - 1].tr : 'سورة ' + Q[s - 1].ar)}</span><button class="mini" data-play-from="${s}-${a}" aria-label="${t('play')}">${ic('play')}</button></div>
      <div class="qt" style="font-size:calc(21px * var(--qs,1))">${esc(Q[s - 1].v[a - 1])}</div><div class="${useAm ? 'amt' : ''}" style="${useAm ? '' : 'line-height:1.9'}">${esc(TR[s - 1][a - 1])}</div></div>`).join('') + `<p class="src">${useAm ? 'ትርጉም፦ ሙሐመድ ሳዲቅና ሙሐመድ ሳኒ ሐቢብ' : t('tafsir') + ' — مجمع الملك فهد'}</p>`;
  };
  const det = $('#ptr');
  if (det.open) fill();
  det.addEventListener('toggle', () => { S.ptrans = det.open; save(); if (det.open) fill(); });
  // السحب بين الصفحات: السحب يمينًا = الصفحة التالية كما في المصحف
  let x0 = null, y0 = 0;
  const mp = $('#mp');
  mp.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  mp.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx > 0 ? p + 1 : p - 1); });
  window.scrollTo(0, 0);
}
function go(p) { if (p >= 1 && p <= 604) location.hash = 'p-' + p; }
addEventListener('keydown', e => { const m = location.hash.match(/^#p-(\d+)$/); if (!m || e.target.matches('input,textarea,select')) return; if (e.key === 'ArrowLeft') go(+m[1] + 1); if (e.key === 'ArrowRight') go(+m[1] - 1); });

/* ---------- المشغّل ---------- */
let RECS = null;
const recitersData = async () => RECS ||= await load('reciters');
const audio = new Audio();
audio.preload = 'auto';
const PL = { q: [], i: 0, on: false, stage: 'ayah', follow: false };
const pad = n => String(n).padStart(3, '0');
async function playQueue(q, follow = false) {
  await recitersData();
  PL.q = q; PL.i = 0; PL.follow = follow; PL.on = true;
  playCur();
}
function recUrl() { const r = RECS.find(x => x.id === S.reciter) || RECS[0]; return r.u; }
function playCur() {
  if (!PL.on || PL.i >= PL.q.length) { stopAudio(); return; }
  const [s, a] = PL.q[PL.i];
  const needB = a === 1 && s !== 1 && s !== 9;
  PL.stage = needB ? 'bism' : 'ayah';
  audio.src = recUrl() + (needB ? '001001' : pad(s) + pad(a)) + '.mp3';
  audio.play().catch(() => {});
  drawPlayer();
  if (PL.follow && location.hash.startsWith('#p-') && PAGES) { const pg = pageOf(s, a); if (('#p-' + pg) !== location.hash) location.hash = 'p-' + pg; }
}
audio.addEventListener('ended', () => {
  if (!PL.on) return;
  if (PL.stage === 'bism') { const [s, a] = PL.q[PL.i]; PL.stage = 'ayah'; audio.src = recUrl() + pad(s) + pad(a) + '.mp3'; audio.play().catch(() => {}); return; }
  PL.i++; playCur();
});
audio.addEventListener('error', () => { if (!PL.on || !audio.getAttribute('src')) return; stopAudio(); toast(framed ? t('audioBlocked') : t('audioFail')); });
audio.addEventListener('play', drawPlayer); audio.addEventListener('pause', drawPlayer);
function stopAudio() { PL.on = false; audio.pause(); audio.removeAttribute('src'); try { audio.load(); } catch {} drawPlayer(); }
async function drawPlayer() {
  let el = $('#player');
  if (!PL.on) { if (el) el.remove(); document.body.classList.remove('hasp'); return; }
  if (!el) { el = document.createElement('div'); el.id = 'player'; el.className = 'player gl'; document.body.appendChild(el); }
  document.body.classList.add('hasp');
  const Q = await load('quran'); await recitersData();
  const [s, a] = PL.q[PL.i] || [1, 1];
  const r = RECS.find(x => x.id === S.reciter) || RECS[0];
  el.innerHTML = `<span class="tile sm" style="background:linear-gradient(145deg,${FRUIT.blackberry[0]},${FRUIT.blackberry[1]})">${ic('headphones')}</span>
    <div class="pi"><b>${esc(isAm() ? Q[s - 1].tr : 'سورة ' + Q[s - 1].ar)} · ${nf(a)}</b><span>${esc(isAm() ? r.en : r.ar)}</span></div>
    <button class="ib" data-pl="prev" aria-label="prev">${ic(isAm() ? 'skip-back' : 'skip-forward')}</button>
    <button class="ib pp" data-pl="toggle" aria-label="${t('play')}">${ic(audio.paused ? 'play' : 'pause')}</button>
    <button class="ib" data-pl="next" aria-label="next">${ic(isAm() ? 'skip-forward' : 'skip-back')}</button>
    <button class="ib" data-pl="stop" aria-label="${t('stop')}">${ic('x')}</button>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pl]'); if (!b) return;
  const k = b.dataset.pl;
  if (k === 'toggle') audio.paused ? audio.play().catch(() => {}) : audio.pause();
  if (k === 'stop') stopAudio();
  if (k === 'next') { PL.i = Math.min(PL.q.length - 1, PL.i + 1); playCur(); }
  if (k === 'prev') { PL.i = Math.max(0, PL.i - 1); playCur(); }
});
async function playFrom(s, a, wholeSurah = true) {
  const Q = await load('quran'); await pagesData();
  const q = []; for (let i = a; i <= Q[s - 1].v.length; i++) q.push([s, i]);
  playQueue(q, location.hash.startsWith('#p-'));
}
async function playPage(p) {
  const Q = await load('quran'); await pagesData();
  const q = []; for (let i = p; i <= 604; i++) q.push(...pageVerses(i, Q));
  playQueue(q, true);
}
async function vReciters() {
  tabs('quran');
  app.innerHTML = top(t('reciters')) + `<div class="skel"></div>`;
  const [R, Q] = await Promise.all([recitersData(), load('quran')]);
  app.innerHTML = top(t('reciters')) + `
    <div class="intro gl sm" style="margin-top:0">${isAm() ? 'ቃሪእ ይምረጡ፤ ከዚያም ማንኛውንም ሱራ ያዳምጡ። ቲላዋው በሙስሐፍና በአንቀጾችም ይሰራል።' : 'اختر القارئ، ثم استمع لأي سورة. يعمل القارئ المختار في المصحف والآيات أيضًا.'}${framed ? `<div class="note" style="margin-top:10px">${t('audioBlocked')}</div>` : ''}</div>
    <label class="mut sm" for="rsel">${t('reciter')}</label>
    <select id="rsel" class="inp" style="margin:6px 0 14px">${R.map(r => `<option value="${r.id}" ${r.id === S.reciter ? 'selected' : ''}>${esc(isAm() ? r.en : r.ar)}</option>`).join('')}</select>
    <h2 class="sec">${t('chooseSurah')}</h2>
    <div class="list gl">${Q.map(s => `<button class="li" data-play-surah="${s.n}"><span class="num">${nf(s.n)}</span><span class="tx"><b>${isAm() ? esc(s.tr) : 'سورة ' + esc(s.ar)}</b><span>${nf(s.v.length)} ${ayatW(s.v.length)}</span></span>${ic('play', 'ch')}</button>`).join('')}</div>`;
  $('#rsel').addEventListener('change', e => { S.reciter = e.target.value; save(); if (PL.on) playCur(); });
}

/* ---------- الأدعية الإضافية ---------- */
let X = null;
const xdata = async () => X ||= await load('duas2');
async function vXduas() {
  tabs('adhkar');
  app.innerHTML = top(L(SECTIONS.find(s => s.id === 'xduas'))) + `<div class="skel"></div>`;
  const D = await xdata();
  app.innerHTML = top(L(SECTIONS.find(s => s.id === 'xduas'))) + `<div class="intro gl sm" style="margin-top:0">${t('xIntro')}</div>
    <div class="list gl" style="margin-top:12px">${D.cats.map(c => `<a class="li" href="#x-${c.id}">${tile('watermelon', 'layers', 'sm')}<span class="tx"><b>${esc(L(c))}</b><span>${nf(D.items.filter(i => i.c === c.id).length)} ${t('duas')}</span></span>${ic(fwd(), 'ch')}</a>`).join('')}</div>`;
}
function xCard(it, idx, Q) {
  const k = `x:${idx}`;
  const title = isAm() ? (it.tm || '') : (it.ta || '');
  const ref = it.q ? `${t('surah')} ${esc(isAm() ? Q[it.q[0][0] - 1].tr : Q[it.q[0][0] - 1].ar)} <bdi dir="ltr">${nf(it.q[0][1])}${it.q.length > 1 ? '–' + nf(it.q[it.q.length - 1][1]) : ''}</bdi>` : esc(isAm() && it.ram ? it.ram : it.r || '');
  const link = it.q ? `#s-${it.q[0][0]}-${it.q[0][1]}` : it.qp ? `#s-${it.qp[0]}-${it.qp[1]}` : '';
  return `<article class="dk-c gl">${title ? `<div class="sm" style="margin-bottom:6px;color:var(--acc)">${esc(title)}</div>` : ''}
    <div class="${it.q ? 'qt' : 'dua'}" ${it.q ? 'style="font-size:calc(22px * var(--qs,1))"' : ''}>${esc(it.ar)}</div>
    ${isAm() ? (it.tl ? `<div class="tl">${esc(it.tl)}</div>` : '') + (it.am ? `<div class="amt" style="margin-top:10px">${esc(it.am)}</div>` : `<div class="note">${t('noAm')}</div>`) : ''}
    ${it.w && !isAm() ? `<div class="note">${esc(it.w)}</div>` : ''}
    <div class="ft"><button class="mini" data-copy-x="${idx}" aria-label="${t('copy')}">${ic('copy')}</button><button class="mini" data-save="${k}" aria-pressed="${isSaved(k)}" aria-label="${t('save')}">${ic('bookmark')}</button>${link ? `<a class="mini" href="${link}" aria-label="${t('openSurah')}">${ic('book-open')}</a>` : ''}</div>
    <div class="src">${t('ref')}: ${ref}</div></article>`;
}
async function vXcat(id) {
  tabs('adhkar');
  const [D, Q] = await Promise.all([xdata(), load('quran')]);
  const c = D.cats.find(x => x.id === id); if (!c) return vNotFound();
  const list = D.items.map((it, i) => [it, i]).filter(([it]) => it.c === id);
  app.innerHTML = top(L(c)) + `<div id="xl">${list.map(([it, i]) => xCard(it, i, Q)).join('')}</div>`;
  $('#xl').addEventListener('click', e => { const b = e.target.closest('[data-copy-x]'); if (b) { const it = D.items[+b.dataset.copyX]; copy(it.ar + (isAm() && it.am ? '\n' + it.am : '') + `\n— ${it.r || ''}`); } });
}

/* ---------- الأذكار ---------- */
async function vAdhkar() {
  tabs('adhkar');
  await hisn();
  const groups = SECTIONS.filter(s => s.k === 'group');
  app.innerHTML = top(t('adhkar'), false) + `
    <a class="li gl" href="#duas" style="margin-bottom:12px">${tile('pomegranate', 'hand-heart', 'sm')}<span class="tx"><b>${esc(L(SECTIONS.find(s => s.id === 'duas')))}</b><span>${nf(HISN.length)}</span></span>${ic(fwd(), 'ch')}</a>
    <a class="li gl" href="#xduas" style="margin-bottom:12px">${tile('watermelon', 'layers', 'sm')}<span class="tx"><b>${esc(L(SECTIONS.find(s => s.id === 'xduas')))}</b><span>${nf(506)}</span></span>${ic(fwd(), 'ch')}</a>
    <a class="li gl" href="#qduas" style="margin-bottom:12px">${tile('fig', 'book-heart', 'sm')}<span class="tx"><b>${esc(L(SECTIONS.find(s => s.id === 'qduas')))}</b><span>${nf(QDUAS.length)}</span></span>${ic(fwd(), 'ch')}</a>
    <div class="grid">${groups.map(g => `<a class="card gl" href="#${g.id}">${tile(g.c, g.icon)}<b>${esc(L(g))}</b><span>${nf(HISN.filter(c => c.g === g.g).length)}</span></a>`).join('')}</div>`;
}
async function vGroup(id) {
  tabs('adhkar');
  const sec = SECTIONS.find(s => s.id === id); if (!sec) return vNotFound();
  await hisn();
  const cats = HISN.filter(c => c.g === sec.g);
  if (cats.length === 1) { location.replace('#c-' + cats[0].id); return; }
  app.innerHTML = top(L(sec)) + `<div class="list gl">${cats.map(c => `<a class="li" href="#c-${c.id}">${tile(sec.c, sec.icon, 'sm')}<span class="tx"><b>${esc(L(c))}</b><span>${nf(c.items.length)} ${t('duas')}</span></span>${ic(fwd(), 'ch')}</a>`).join('')}</div>`;
}
const counts = {};
async function vCat(id) {
  tabs('adhkar');
  await hisn();
  const c = HMAP[id]; if (!c) return vNotFound();
  const sec = SECTIONS.find(s => s.g === c.g);
  const needQA = c.items.some(i => i.q) && isAm();
  app.innerHTML = top(L(c)) + `<div id="dl">${c.items.map((it, i) => {
    const k = `d:${c.id}:${i}`, n = it.n || 1, done = counts[k] || 0;
    return `<article class="dk-c gl">
      <div class="dua">${esc(duaText(it.ar))}</div>
      ${isAm() ? (it.tl ? `<div class="tl">${esc(it.tl)}</div>` : '') + (it.am ? `<div class="amt" style="margin-top:10px">${esc(it.am)}</div>` : `<div class="note">${t('noAm')}</div>`) : ''}
      ${it.q ? `<div class="lk">${it.q.filter((x, j) => j === 0).map(([s, a]) => `<a href="#s-${s}-${a}">${ic('book-open')}${t('inQuran')} <bdi dir="ltr">${nf(s)}:${nf(a)}</bdi></a>`).join('')}</div>` : ''}
      <div class="ft">
        <button class="mini" data-copy-d="${i}" aria-label="${t('copy')}">${ic('copy')}</button>
        <button class="mini" data-save="${k}" aria-pressed="${isSaved(k)}" aria-label="${t('save')}">${ic('bookmark')}</button>
        <button class="cnt ${done >= n ? 'fin' : ''}" data-cnt="${i}" data-n="${n}" aria-label="${t('tapCount')}"><span>${done >= n ? t('done') : `${nf(done)} / ${nf(n)}`}</span><i>${ic(done >= n ? 'check' : 'plus')}</i></button>
      </div>
      <div class="src">${t('fromHisn')}${isAm() && it.am ? ' · ' + (it.q ? 'ትርጉም፦ ሙሐመድ ሳዲቅና ሙሐመድ ሳኒ ሐቢብ' : 'ትርጉም፦ Masnun Dua (IslamicAPI)') : ''}</div>
    </article>`;
  }).join('')}</div>
  ${sec ? `<div class="lk" style="justify-content:center"><a href="#${sec.id}">${ic(sec.icon)}${esc(L(sec))}</a></div>` : ''}`;
  $('#dl').addEventListener('click', e => {
    const b = e.target.closest('[data-cnt]');
    if (b) {
      const i = +b.dataset.cnt, n = +b.dataset.n, k = `d:${c.id}:${i}`;
      counts[k] = (counts[k] || 0) + 1; if (counts[k] > n) counts[k] = 0;
      const done = counts[k] >= n;
      b.classList.toggle('fin', done);
      b.querySelector('span').textContent = done ? t('done') : `${nf(counts[k])} / ${nf(n)}`;
      b.querySelector('i').innerHTML = ic(done ? 'check' : 'plus');
      try { navigator.vibrate?.(done ? [20, 40, 20] : 8); } catch {}
      return;
    }
    const cp = e.target.closest('[data-copy-d]');
    if (cp) { const it = c.items[+cp.dataset.copyD]; copy(duaText(it.ar) + (isAm() && it.am ? '\n' + it.am : '') + `\n— ${t('fromHisn')}`); }
  });
  window.scrollTo(0, 0);
}
async function vDuas() {
  tabs('adhkar');
  await hisn();
  app.innerHTML = top(L(SECTIONS.find(s => s.id === 'duas'))) + `<input class="inp" id="df" placeholder="${t('search')}" style="margin-bottom:12px" autocomplete="off"><div class="list gl" id="dlst"></div>`;
  const secOf = g => SECTIONS.find(s => s.g === g) || SECTIONS[0];
  const draw = q => {
    const na = normAr(q), qa = q.trim();
    $('#dlst').innerHTML = HISN.filter(c => !qa || (hasAr(qa) ? normAr(c.ar).includes(na) : c.am.includes(qa))).map(c => { const s = secOf(c.g); return `<a class="li" href="#c-${c.id}">${tile(s.c, s.icon, 'sm')}<span class="tx"><b>${esc(L(c))}</b><span>${esc(L(s))} · ${nf(c.items.length)}</span></span>${ic(fwd(), 'ch')}</a>`; }).join('') || `<div class="empty">${t('noResults')}</div>`;
  };
  draw('');
  $('#df').addEventListener('input', e => draw(e.target.value));
}
async function vQduas() {
  tabs('adhkar');
  app.innerHTML = top(L(SECTIONS.find(s => s.id === 'qduas'))) + `<div class="skel"></div><div class="skel"></div>`;
  const [Q, QA] = await Promise.all([load('quran'), (isAm() || S.showAm) ? load('quran-am') : Promise.resolve(null)]);
  app.innerHTML = top(L(SECTIONS.find(s => s.id === 'qduas'))) + QDUAS.map(r => {
    const [a, b] = Array.isArray(r[0]) ? r : [r, r];
    const s = a[0], vs = []; for (let i = a[1]; i <= b[1]; i++) vs.push(i);
    const k = `a:${s}:${a[1]}`;
    return `<article class="ay gl"><div class="hd">${tile('fig', 'book-heart', 'sm')}<span class="sp">${t('surah')} ${esc(isAm() ? Q[s - 1].tr : Q[s - 1].ar)} · ${nf(a[1])}${b[1] !== a[1] ? '–' + nf(b[1]) : ''}</span>
      <button class="mini" data-save="${k}" aria-pressed="${isSaved(k)}" aria-label="${t('save')}">${ic('bookmark')}</button></div>
      <div class="qt">${vs.map(v => `${esc(Q[s - 1].v[v - 1])} <span style="font-family:Amiri">﴿${nf(v)}﴾</span>`).join(' ')}</div>
      ${QA ? `<div class="amt">${vs.map(v => esc(QA[s - 1][v - 1])).join(' ')}</div>` : ''}
      <div class="lk"><a href="#s-${s}-${a[1]}">${ic('book-open')}${t('openSurah')}</a></div></article>`;
  }).join('');
}

/* ---------- أسماء الله ---------- */
async function vNames() {
  app.innerHTML = top(L(SECTIONS.find(s => s.id === 'names'))) + `<div class="skel"></div>`;
  const N = await load('names');
  app.innerHTML = top(L(SECTIONS.find(s => s.id === 'names'))) + `
    <p class="intro gl sm" style="margin-top:0">${isAm() ? 'በቲርሚዚ ዘገባ የሚታወቀው የ99 ስሞች ዝርዝር። አንዳንዶቹ ከቁርኣን አንቀጽ ጋር ተያይዘዋል።' : 'القائمة المشهورة في رواية الترمذي. بعض الأسماء مرتبطة بآية وردت فيها.'}</p>
    <div class="names">${N.map((x, i) => `<div class="nm-c gl"><span class="n">${nf(i + 1)}</span><span class="ar">${esc(x.ar)}</span><span class="tr">${esc(x.tr)}</span>
      ${x.r && x.r[0] ? `<a class="lk" href="#s-${x.r[0][0]}-${x.r[0][1]}" style="margin-top:4px"><span style="display:inline-flex;gap:4px;align-items:center;font-size:12px;padding:4px 10px;border-radius:999px;background:var(--accs)">${ic('book-open')}<bdi dir="ltr">${nf(x.r[0][0])}:${nf(x.r[0][1])}</bdi></span></a>` : ''}</div>`).join('')}</div>`;
}

/* ---------- الأدلة ---------- */
async function vGuide(id) {
  const g = GUIDES[id], sec = SECTIONS.find(s => s.id === id);
  if (!g || !sec) return vNotFound();
  const needQ = g.v && g.v.length;
  let Q, QA;
  if (needQ) { app.innerHTML = top(L(sec)) + `<div class="skel"></div>`; [Q, QA] = await Promise.all([load('quran'), (isAm() || S.showAm) ? load('quran-am') : Promise.resolve(null)]); }
  await hisn();
  const links = l => l ? `<div class="lk">${l.map(x => x.c ? `<a href="#c-${x.c}">${ic('sparkles')}${esc(L(HMAP[x.c]))}</a>` : x.s ? `<a href="#s-${x.s}">${ic('book-open')}${t('surah')} ${x.s === 1 ? (isAm() ? 'Al-Fatihah' : 'الفاتحة') : (isAm() ? 'Al-Ikhlas' : 'الإخلاص')}</a>` : x.t === 'qibla' ? `<a href="#qibla">${ic('compass')}${esc(L(SECTIONS.find(s => s.id === 'qibla')))}</a>` : '').join('')}</div>` : '';
  const tb = g.table && L(g.table);
  app.innerHTML = top(L(sec)) + `
    <div class="intro gl" style="display:flex;gap:14px;align-items:flex-start">${tile(sec.c, sec.icon)}<div>${esc(L(g).intro)}</div></div>
    ${tb ? `<div class="blk gl"><h3>${esc(tb.t)}</h3><div class="tbl">${tb.rows.map(r => `<div class="gl">${esc(r[0])}<b>${esc(r[1])}</b></div>`).join('')}</div><p class="mut sm" style="margin:12px 0 0">${esc(tb.note)}</p></div>` : ''}
    ${needQ ? g.v.map(([s, a]) => `<article class="ay gl" style="margin-top:12px"><div class="hd">${tile('grape', 'book-open', 'sm')}<span class="sp">${t('surah')} ${esc(isAm() ? Q[s - 1].tr : Q[s - 1].ar)} · ${nf(a)}</span></div>
      <div class="qt">${esc(Q[s - 1].v[a - 1])} <span style="font-family:Amiri">﴿${nf(a)}﴾</span></div>${QA ? `<div class="amt">${esc(QA[s - 1][a - 1])}</div>` : ''}</article>`).join('') : ''}
    ${g.steps ? `<div class="steps">${g.steps.map((st, i) => { const x = L(st); return `<div class="st gl"><span class="num">${nf(i + 1)}</span><div><b>${esc(x[0])}</b><p>${esc(x[1])}</p>${links(st.l)}</div></div>`; }).join('')}</div>` : ''}
    ${g.calc ? `<div class="blk gl"><h3>${t('calcT')}</h3><label class="mut sm" for="zc">${t('calcAmt')}</label><input class="inp" id="zc" type="number" inputmode="decimal" min="0" style="margin-top:6px"><div style="margin-top:12px">${t('calcRes')}: <b id="zr" style="font-weight:400;color:var(--acc);font-size:22px">0</b></div><p class="mut sm" style="margin:6px 0 0">${t('calcNote')}</p></div>` : ''}
    ${(g.lists || []).map(ls => { const x = L(ls); return `<div class="blk gl"><h3>${esc(x.t)}</h3><ul>${x.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>${links(ls.l)}</div>`; }).join('')}
    ${g.extra ? (x => `<div class="blk gl"><h3>${esc(x.t)}</h3><ul>${x.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`)(L(g.extra)) : ''}
    ${g.note ? `<p class="mut sm" style="margin:14px 6px">${esc(L(g.note))}</p>` : ''}`;
  const zc = $('#zc');
  if (zc) zc.addEventListener('input', () => { const v = parseFloat(zc.value) || 0; $('#zr').textContent = (v * 0.025).toLocaleString(isAm() ? 'en-US' : 'ar-SA', { maximumFractionDigits: 2 }); });
  window.scrollTo(0, 0);
}

/* ---------- الصلاة ---------- */
function vPrayer() {
  tabs('prayer');
  const np = nextPrayer();
  const tt = np && np.tt;
  app.innerHTML = top(L(SECTIONS.find(s => s.id === 'prayer')), false, `<a class="ib" href="#qibla" aria-label="${t('qiblaDeg')}">${ic('compass')}</a>`) + (tt ? `
    <div class="hero gl"><div class="nm">${t('next')}</div><div class="pt">${esc(L(np.p))}</div><div class="cd">${esc(fmtTime(np.at))} · ${t('remaining')} <b id="cdn">${cd(np.at - new Date())}</b></div>
      <div class="loc">${ic('map-pin')}<span>${esc(locName())} · ${esc(hijriStr())}</span></div><span class="moon">${tile('orange', np.p.icon)}</span></div>
    <div class="list gl pt-l" style="margin-top:12px">${PRAYERS.map(p => `<div class="li ${p.id === np.p.id ? 'on' : ''}">${tile(p.id === np.p.id ? 'orange' : 'olive', p.icon, 'sm')}<span class="tx"><b>${esc(L(p))}</b></span><span class="tm">${esc(fmtTime(tt[p.id]))}</span></div>`).join('')}</div>
    ${tt.ram ? `<p class="mut sm" style="margin:10px 6px">${t('ishaRamadan')}</p>` : ''}` : `<div class="intro gl">${t('noLocYet')}</div>`) + `
    <div class="blk gl"><h3>${t('location')}</h3>${S.loc ? `<p class="mut sm" style="margin:0">${esc(locName())} · ${nf(S.loc.lat)}، ${nf(S.loc.lng)}</p>` : ''}${locPicker()}</div>
    <div class="blk gl"><h3>${t('method')}</h3><select class="inp" id="meth">${METHODS.map(m => `<option value="${m.id}" ${(S.method || S.loc?.m || 'UmmAlQura') === m.id ? 'selected' : ''}>${esc(L(m))}</option>`).join('')}</select>
      <div class="field"><label>${t('madhab')}</label><div class="seg"><button data-mad="shafi" aria-pressed="${S.madhab !== 'hanafi'}">${t('shafi')}</button><button data-mad="hanafi" aria-pressed="${S.madhab === 'hanafi'}">${t('hanafi')}</button></div></div></div>`;
  $('#meth').addEventListener('change', e => { S.method = e.target.value; save(); route(); });
  clearInterval(tick);
  if (np) tick = setInterval(() => { const el = $('#cdn'); if (!el) return clearInterval(tick); const ms = np.at - new Date(); if (ms <= 0) { clearInterval(tick); route(); } else el.textContent = cd(ms); }, 1000);
}

/* ---------- القبلة ---------- */
let compassOn = false;
function vQibla() {
  tabs('prayer');
  if (!S.loc) { app.innerHTML = top(L(SECTIONS.find(s => s.id === 'qibla'))) + `<div class="intro gl">${t('noLocYet')}${locPicker()}</div>`; return; }
  const q = Qibla(new Coordinates(S.loc.lat, S.loc.lng));
  app.innerHTML = top(L(SECTIONS.find(s => s.id === 'qibla'))) + `
    <div class="qb gl"><div class="mut">${t('qiblaDeg')}</div><div class="deg">${nf(Math.round(q))}°</div>
      <div class="dial gl"><div class="ring" id="ring"><span>N</span></div>
        <svg class="arrow" id="arr" viewBox="0 0 100 100" style="transform:rotate(${q}deg)"><path d="M50 30 L50 54" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M50 22 L60 36 L40 36 Z" fill="currentColor"/><rect x="41" y="3" width="18" height="15" rx="2.5" fill="currentColor"/><rect x="41" y="7" width="18" height="2.6" fill="var(--bg)" opacity=".8"/><circle cx="50" cy="56" r="6" fill="currentColor"/></svg></div>
      <p id="qst" class="mut sm">${esc(locName())}</p>
      <button class="btn" id="cmp">${ic('compass')}<span>${t('startCompass')}</span></button>
      <p class="mut sm" style="margin-top:14px">${t('compassNote')}</p></div>`;
  $('#cmp').addEventListener('click', async () => {
    try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') throw 0; } } catch { $('#qst').textContent = t('noCompass'); return; }
    if (compassOn) return; compassOn = true;
    let got = false;
    const onO = e => {
      let h = null;
      if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;
      else if (e.absolute && typeof e.alpha === 'number') h = 360 - e.alpha;
      if (h == null) return;
      got = true;
      const ring = $('#ring'), arr = $('#arr'); if (!ring) { removeEventListener('deviceorientationabsolute', onO); removeEventListener('deviceorientation', onO); compassOn = false; return; }
      ring.style.transform = `rotate(${-h}deg)`;
      arr.style.transform = `rotate(${q - h}deg)`;
      const diff = Math.abs(((q - h + 540) % 360) - 180);
      $('#qst').textContent = diff < 6 ? t('facing') : t('turn');
    };
    addEventListener('deviceorientationabsolute', onO);
    addEventListener('deviceorientation', onO);
    setTimeout(() => { if (!got && $('#qst')) $('#qst').textContent = t('noCompass'); }, 3000);
  });
}

/* ---------- السبحة ---------- */
let tb = { i: 0, n: 0, r: 0 };
function vTasbih() {
  const draw = () => {
    const x = TASBIH[tb.i], p = Math.min(1, tb.n / x.t), R = 47, C = 2 * Math.PI * R;
    app.innerHTML = top(L(SECTIONS.find(s => s.id === 'tasbih'))) + `
      <div class="chips">${TASBIH.map((y, i) => `<button data-ti="${i}" aria-pressed="${i === tb.i}" style="font-family:Amiri;font-size:17px">${esc(y.ar)}</button>`).join('')}</div>
      <div class="tb gl"><div class="ph">${esc(x.ar)}</div>${isAm() ? `<div class="mut">${esc(x.am)}</div>` : ''}
        <button class="orb gl" id="orb" aria-label="${t('tapCount')}"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${R}" stroke="var(--soft)"/><circle cx="50" cy="50" r="${R}" stroke="var(--acc)" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}"/></svg><span id="tn">${nf(tb.n)}</span></button>
        <div class="mut">${t('target')} ${nf(x.t)} · ${t('round')} ${nf(tb.r)}</div>
        <div style="margin-top:14px"><button class="btn gh" id="trs">${ic('rotate-ccw')}<span>${t('reset')}</span></button></div></div>`;
    $('#orb').addEventListener('click', () => { tb.n++; if (tb.n >= x.t) { if (tb.n > x.t) { tb.n = 1; } else { tb.r++; try { navigator.vibrate?.([30, 50, 30]); } catch {} } } else { try { navigator.vibrate?.(6); } catch {} } draw(); });
    $('#trs').addEventListener('click', () => { tb.n = 0; tb.r = 0; draw(); });
    document.querySelectorAll('[data-ti]').forEach(b => b.addEventListener('click', () => { tb = { i: +b.dataset.ti, n: 0, r: 0 }; draw(); }));
  };
  draw();
}

/* ---------- التقويم الهجري ---------- */
function vHijri() {
  const now = new Date(), h = hijriParts(now);
  const up = SEASONS.map(s => { for (let i = 0; i < 400; i++) { const d = new Date(now.getTime() + i * 86400000), x = hijriParts(d); if (x && x.m === s.m && x.d === s.d) return { s, i, d }; } return { s, i: -1 }; }).filter(x => x.i >= 0).sort((a, b) => a.i - b.i);
  app.innerHTML = top(L(SECTIONS.find(s => s.id === 'hijri'))) + `
    <div class="hero gl"><div class="nm">${t('hijriToday')}</div><div class="pt" style="font-size:34px">${esc(hijriStr(now))}</div><div class="cd">${esc(gregStr(now))}</div><span class="moon">${tile('dragon', 'moon')}</span></div>
    <h2 class="sec">${t('seasons')}</h2>
    <div class="list gl">${up.map(x => `<div class="li">${tile('dragon', 'calendar-days', 'sm')}<span class="tx"><b>${esc(L(x.s))}</b><span>${esc(x.d.toLocaleDateString(isAm() ? 'am-ET' : 'ar-SA-u-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' }))}</span></span><span class="mut sm">${x.i === 0 ? t('today') : `${t('daysLeft')} ${nf(x.i)} ${x.i === 1 ? t('day') : t('daysW')}`}</span></div>`).join('')}</div>
    <h2 class="sec">${t('months')}</h2>
    <div class="list gl">${HIJRI_MONTHS[isAm() ? 'am' : 'ar'].map((m, i) => `<div class="li ${h && h.m === i + 1 ? 'on' : ''}" style="${h && h.m === i + 1 ? 'background:var(--accs)' : ''}"><span class="num">${nf(i + 1)}</span><span class="tx"><b>${esc(m)}</b></span></div>`).join('')}</div>
    <p class="mut sm" style="margin:12px 6px">${isAm() ? 'ቀኑ በኡሙል ቁራ አቆጣጠር ይሰላል፤ በአገርዎ በጨረቃ ዕይታ ምክንያት አንድ ቀን ሊለያይ ይችላል።' : 'التاريخ محسوب بتقويم أم القرى، وقد يختلف يومًا عن رؤية الهلال في بلدك.'}</p>`;
}

/* ---------- المحفوظات ---------- */
async function vSaved() {
  app.innerHTML = top(L(SECTIONS.find(s => s.id === 'saved'))) + `<div class="skel"></div>`;
  if (!S.saved.length) { app.innerHTML = top(L(SECTIONS.find(s => s.id === 'saved'))) + `<div class="empty gl">${t('noSaved')}</div>`; return; }
  await hisn();
  const needQ = S.saved.some(k => k[0] === 'a');
  const [Q, QA] = needQ ? await Promise.all([load('quran'), (isAm() || S.showAm) ? load('quran-am') : null]) : [null, null];
  const XD = S.saved.some(k => k[0] === 'x') ? await xdata() : null;
  const QQ = XD ? await load('quran') : null;
  app.innerHTML = top(L(SECTIONS.find(s => s.id === 'saved'))) + S.saved.map(k => {
    const p = k.split(':');
    if (p[0] === 'a') { const s = +p[1], a = +p[2]; if (!Q[s - 1]) return ''; return `<article class="ay gl"><div class="hd">${tile('grape', 'book-open', 'sm')}<span class="sp">${t('surah')} ${esc(isAm() ? Q[s - 1].tr : Q[s - 1].ar)} · ${nf(a)}</span><button class="mini" data-save="${k}" aria-pressed="true">${ic('bookmark')}</button></div><div class="qt">${esc(Q[s - 1].v[a - 1])}</div>${QA ? `<div class="amt">${esc(QA[s - 1][a - 1])}</div>` : ''}<div class="lk"><a href="#s-${s}-${a}">${ic('book-open')}${t('openSurah')}</a></div></article>`; }
    if (p[0] === 'x') { const it = XD && XD.items[+p[1]]; return it ? xCard(it, +p[1], Q || QQ) : ''; }
    const c = HMAP[+p[1]], it = c && c.items[+p[2]]; if (!it) return '';
    return `<article class="dk-c gl"><div class="hd" style="display:flex;align-items:center;gap:8px;margin-bottom:6px">${tile('pomegranate', 'hand-heart', 'sm')}<span style="flex:1" class="sm mut">${esc(L(c))}</span><button class="mini" data-save="${k}" aria-pressed="true">${ic('bookmark')}</button></div><div class="dua">${esc(duaText(it.ar))}</div>${isAm() && it.am ? `<div class="amt" style="margin-top:8px">${esc(it.am)}</div>` : ''}<div class="lk"><a href="#c-${c.id}">${ic('sparkles')}${t('goTo')}</a></div></article>`;
  }).join('');
}

/* ---------- البحث ---------- */
let SI = null;
async function searchIndex() {
  if (SI) return SI;
  const [Q, QS, QA, , XD] = await Promise.all([load('quran'), load('quran-search'), load('quran-am'), hisn(), xdata()]);
  const duas = [];
  HISN.forEach(c => c.items.forEach((it, i) => duas.push({ c, i, it, n: normAr(it.ar) })));
  XD.items.forEach((it, i) => { const c = XD.cats.find(x => x.id === it.c); duas.push({ x: true, c, i, it, n: normAr(it.ar + ' ' + (it.ta || '')) }); });
  const cats = HISN.map(c => ({ c, n: normAr(c.ar) }));
  SI = { Q, QS, QA, duas, cats };
  return SI;
}
function hl(text, q) {
  const s = esc(text); if (!q) return s;
  const i = text.indexOf(q); if (i < 0) return s;
  return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
}
async function vSearch(initial = '') {
  app.innerHTML = top(t('searchT')) + `<input class="inp" id="q" type="search" placeholder="${t('search')}" autocomplete="off" enterkeyhint="search" value="${esc(initial)}">
    <div class="chips" id="sk" style="margin-top:10px"></div><div id="sr"><div class="empty">${t('loading')}</div></div>`;
  const input = $('#q'); input.focus();
  let kind = 'all';
  const I = await searchIndex();
  const run = () => {
    const raw = input.value.trim();
    if (raw.length < 2) { $('#sk').innerHTML = ''; $('#sr').innerHTML = `<div class="empty">${t('typeMore')}</div>`; return; }
    const ar = hasAr(raw), eth = hasEth(raw), nq = ar ? normAr(raw) : raw.toLowerCase();
    const R = { sec: [], q: [], d: [], c: [] };
    SECTIONS.forEach(s => { if ((ar ? normAr(s.ar) : s.am.toLowerCase()).includes(nq)) R.sec.push(s); });
    I.Q.forEach(s => { if ((ar && normAr(s.ar).includes(nq)) || (!ar && s.tr.toLowerCase().includes(nq))) R.sec.push({ surah: s }); });
    I.cats.forEach(x => { if (ar ? x.n.includes(nq) : x.c.am.includes(raw)) R.c.push(x.c); });
    OCCASIONS.forEach(o => { if ((ar ? normAr(o.ar) : o.am).includes(ar ? nq : raw) && !R.c.includes(HMAP[o.c])) R.c.push(HMAP[o.c]); });
    outer: for (let s = 0; s < 114; s++) for (let a = 0; a < I.QS[s].length; a++) {
      if (ar ? I.QS[s][a].includes(nq) : (eth && I.QA[s][a].includes(raw))) { R.q.push([s, a]); if (R.q.length >= 80) break outer; }
    }
    for (const x of I.duas) { if (ar ? x.n.includes(nq) : (eth && x.it.am && x.it.am.includes(raw))) { R.d.push(x); if (R.d.length >= 80) break; } }
    const groups = [['all', t('all'), R.sec.length + R.c.length + R.q.length + R.d.length], ['sec', t('secSearch'), R.sec.length + R.c.length], ['q', t('quranSearch'), R.q.length], ['d', t('duaSearch'), R.d.length]];
    $('#sk').innerHTML = groups.map(([k, l, n]) => `<button data-k="${k}" aria-pressed="${kind === k}">${esc(l)} ${nf(n)}</button>`).join('');
    const out = [];
    if (kind === 'all' || kind === 'sec') {
      R.sec.slice(0, 20).forEach(s => out.push(s.surah ? `<a class="res gl" href="#s-${s.surah.n}"><div class="rh">${ic('book-open')}${t('surah')}</div><b style="font-weight:400;font-size:18px">${esc(isAm() ? s.surah.tr : 'سورة ' + s.surah.ar)}</b></a>` : `<a class="res gl" href="#${s.id}" style="display:flex;align-items:center;gap:12px">${tile(s.c, s.icon, 'sm')}<b style="font-weight:400;font-size:17px">${esc(L(s))}</b></a>`));
      R.c.slice(0, 30).forEach(c => out.push(`<a class="res gl" href="#c-${c.id}"><div class="rh">${ic('sparkles')}${t('fromHisn')}</div><b style="font-weight:400;font-size:17px">${esc(L(c))}</b></a>`));
    }
    if (kind === 'all' || kind === 'q') R.q.slice(0, kind === 'all' ? 25 : 80).forEach(([s, a]) => out.push(`<a class="res gl" href="#s-${s + 1}-${a + 1}"><div class="rh">${ic('book-open')}${t('surah')} ${esc(isAm() ? I.Q[s].tr : I.Q[s].ar)} · ${nf(a + 1)}</div><div class="qt">${esc(I.Q[s].v[a])}</div>${eth || isAm() ? `<div class="amt">${hl(I.QA[s][a], eth ? raw : '')}</div>` : ''}</a>`));
    if (kind === 'all' || kind === 'd') R.d.slice(0, kind === 'all' ? 20 : 50).forEach(x => out.push(`<a class="res gl" href="${x.x ? '#x-' + x.c.id : '#c-' + x.c.id}"><div class="rh">${ic('hand-heart')}${esc(L(x.c))}</div><div class="dua">${esc(duaText(x.it.ar))}</div>${(eth || isAm()) && x.it.am ? `<div class="amt">${hl(x.it.am, eth ? raw : '')}</div>` : ''}</a>`));
    $('#sr').innerHTML = out.join('') || `<div class="empty">${t('noResults')}</div>`;
  };
  let tm;
  input.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 220); });
  $('#sk').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { kind = b.dataset.k; run(); } });
  run();
}

/* ---------- الإعدادات والمصادر ---------- */
function vSettings() {
  tabs('settings');
  app.innerHTML = top(t('settings'), false) + `
    <div class="blk gl" style="margin-top:0"><h3>${t('lang')}</h3><div class="seg"><button data-lang="ar" aria-pressed="${S.lang === 'ar'}" style="font-family:Taj">العربية</button><button data-lang="am" aria-pressed="${S.lang === 'am'}" style="font-family:Eth">አማርኛ</button></div></div>
    <div class="blk gl"><h3>${t('theme')}</h3><div class="seg">${['auto', 'light', 'dark'].map(m => `<button data-theme="${m}" aria-pressed="${S.theme === m}">${t(m)}</button>`).join('')}</div></div>
    <div class="blk gl"><h3>${t('fontSize')}</h3><input type="range" id="qs" min="0.8" max="1.6" step="0.1" value="${S.qs}" style="width:100%;accent-color:var(--acc)"><div class="qt" style="font-size:calc(26px * var(--qs,1));text-align:center">ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ</div>
      ${!isAm() ? `<label style="display:flex;align-items:center;gap:10px;margin-top:12px"><input type="checkbox" id="sa" ${S.showAm ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--acc)"> ${t('showAm')}</label>` : ''}</div>
    <a class="li gl" href="#prayer" style="margin-top:12px">${tile('orange', 'clock', 'sm')}<span class="tx"><b>${t('method')} · ${t('location')}</b><span>${esc(locName() || t('noLocYet'))}</span></span>${ic(fwd(), 'ch')}</a>
    <a class="li gl" href="#saved" style="margin-top:12px">${tile('blueberry', 'bookmark', 'sm')}<span class="tx"><b>${esc(L(SECTIONS.find(s => s.id === 'saved')))}</b><span>${nf(S.saved.length)}</span></span>${ic(fwd(), 'ch')}</a>
    <a class="li gl" href="#about" style="margin-top:12px">${tile('coconut', 'scroll-text', 'sm')}<span class="tx"><b>${t('sources')}</b></span>${ic(fwd(), 'ch')}</a>
    <p class="mut sm" style="margin:16px 6px">${t('install')}</p>`;
  $('#qs').addEventListener('input', e => { S.qs = +e.target.value; document.documentElement.style.setProperty('--qs', S.qs); save(); });
  $('#sa')?.addEventListener('change', e => { S.showAm = e.target.checked; save(); });
}
function vAbout() {
  app.innerHTML = top(t('sources')) + `<div class="intro gl">${esc(t('about'))}</div>
    <div class="list gl" style="margin-top:12px">${SOURCES[isAm() ? 'am' : 'ar'].map(([h, d]) => `<div class="li" style="align-items:flex-start">${tile('coconut', 'scroll-text', 'sm')}<span class="tx"><b>${esc(h)}</b><span>${esc(d)}</span></span></div>`).join('')}</div>
    ${isAm() ? `<p class="mut sm" style="margin:14px 6px">${t('reviewNote')}</p>` : ''}`;
}
function vNotFound() { location.replace('#'); }

/* ---------- الموجّه ---------- */
const TAB = h => !h ? 'home' : /^(quran|s-|p-|m-|reciters)/.test(h) ? 'quran' : /^(prayer|qibla)/.test(h) ? 'prayer' : /^(adhkar|g-|c-|duas|qduas|xduas|x-)/.test(h) ? 'adhkar' : h === 'settings' || h === 'about' || h === 'saved' ? 'settings' : 'home';
async function route() {
  clearInterval(tick);
  const h = decodeURIComponent(location.hash.slice(1));
  tabs(TAB(h));
  let m;
  try {
    if (!h) await vHome();
    else if (h === 'quran') await vQuran();
    else if ((m = h.match(/^p-(\d+)$/))) await vMushaf(+m[1]);
    else if ((m = h.match(/^m-(\d+)$/))) { await pagesData(); location.replace('#p-' + pageOf(+m[1], 1)); }
    else if (h === 'reciters') await vReciters();
    else if (h === 'xduas') await vXduas();
    else if ((m = h.match(/^x-([a-z0-9-]+)$/))) await vXcat(m[1]);
    else if ((m = h.match(/^s-(\d+)(?:-(\d+))?$/))) await vSurah(+m[1], m[2] ? +m[2] : 0);
    else if (h === 'prayer') vPrayer();
    else if (h === 'qibla') vQibla();
    else if (h === 'adhkar') await vAdhkar();
    else if (h.startsWith('g-')) await vGroup(h);
    else if ((m = h.match(/^c-(\d+)$/))) await vCat(+m[1]);
    else if (h === 'duas') await vDuas();
    else if (h === 'qduas') await vQduas();
    else if (h === 'names') await vNames();
    else if (GUIDES[h]) await vGuide(h);
    else if (h === 'tasbih') vTasbih();
    else if (h === 'hijri') vHijri();
    else if (h === 'saved') await vSaved();
    else if (h === 'search') await vSearch();
    else if (h === 'settings') vSettings();
    else if (h === 'about') vAbout();
    else vNotFound();
  } catch (e) {
    console.error(e);
    app.innerHTML = top(t('app')) + `<div class="empty gl">${isAm() ? 'ይቅርታ፣ ገጹን መጫን አልተቻለም። እንደገና ይሞክሩ።' : 'تعذّر تحميل الصفحة. حاول مرة أخرى.'}</div>`;
  }
  if (!/^s-\d+-\d+$/.test(h)) window.scrollTo(0, 0);
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-back]'); if (b) { if (history.length > 1) history.back(); else location.hash = ''; return; }
  const g = e.target.closest('[data-go]'); if (g) { location.hash = g.dataset.go; return; }
  const sv = e.target.closest('[data-save]'); if (sv) { toggleSave(sv.dataset.save, sv); return; }
  const lc = e.target.closest('[data-locate]'); if (lc) { locate(lc.querySelector('span') || lc); return; }
  const lg = e.target.closest('[data-lang]'); if (lg) { S.lang = lg.dataset.lang; save(); applyLang(); route(); return; }
  const th = e.target.closest('[data-theme]'); if (th) { S.theme = th.dataset.theme; save(); applyTheme(); route(); return; }
  const pf = e.target.closest('[data-play-from]'); if (pf) { const [ss, aa] = pf.dataset.playFrom.split('-').map(Number); playFrom(ss, aa); return; }
  const ps = e.target.closest('[data-play-surah]'); if (ps) { playFrom(+ps.dataset.playSurah, 1); return; }
  const pp = e.target.closest('[data-play-page]'); if (pp) { playPage(+pp.dataset.playPage); return; }
  const pg = e.target.closest('[data-pg]'); if (pg) { go(+pg.dataset.pg); return; }
  const mn = e.target.closest('[data-manual]');
  if (mn) { const la = parseFloat($('#mlat').value), lo = parseFloat($('#mlng').value); if (isFinite(la) && isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180) { const tz = deviceTz(); S.loc = { lat: +la.toFixed(4), lng: +lo.toFixed(4), tz, m: /Riyadh|Aden|Kuwait|Qatar|Bahrain/.test(tz) ? 'UmmAlQura' : 'MuslimWorldLeague' }; save(); route(); } else toast(t('badCoords')); return; }
  const md = e.target.closest('[data-mad]'); if (md) { S.madhab = md.dataset.mad; save(); route(); return; }
});
document.addEventListener('change', e => { if (e.target.matches('[data-city]') && e.target.value) setCity(e.target.value); });
addEventListener('hashchange', route);

applyTheme(); applyLang(); route();
if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
