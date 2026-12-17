// 画面の言葉（15言語）
// 文言は js/lang/<言語>.js にあり、コードではキー（'room.gate' など）だけを使う
// 言語の決め方：URL の ?lang= → この端末に保存した選択 → 端末の言語 → 英語
import ja from './lang/ja.js';
import en from './lang/en.js';
import es from './lang/es.js';
import pt from './lang/pt.js';
import de from './lang/de.js';
import fr from './lang/fr.js';
import it from './lang/it.js';
import ko from './lang/ko.js';
import zhTW from './lang/zh-TW.js';
import id from './lang/id.js';
import ru from './lang/ru.js';
import vi from './lang/vi.js';
import tr from './lang/tr.js';
import th from './lang/th.js';
import ar from './lang/ar.js';

const PACKS = { ja, en, es, pt, de, fr, it, ko, 'zh-TW': zhTW, id, ru, vi, tr, th, ar };
// 選ぶ欄に並べる順
export const LANGS = ['ja', 'en', 'es', 'pt', 'de', 'fr', 'it', 'ko', 'zh-TW', 'id', 'ru', 'vi', 'tr', 'th', 'ar'];

// 言語ごとの書体（Google Fonts）。日本語・英語は明朝の Shippori Mincho、ほかはその文字を正しく描ける Noto 系
const FONTS = {
  ko: ['Noto+Serif+KR:wght@500;800', 'Noto Serif KR'],
  'zh-TW': ['Noto+Serif+TC:wght@500;800', 'Noto Serif TC'],
  th: ['Noto+Serif+Thai:wght@500;800', 'Noto Serif Thai'],
  ar: ['Noto+Naskh+Arabic:wght@500;700', 'Noto Naskh Arabic'],
};
const LATIN = ['Noto+Serif:wght@500;800', 'Noto Serif']; // ラテン文字・キリル文字・ベトナム語・トルコ語
const fontOf = (l) => (l === 'ja' || l === 'en' ? null : FONTS[l] || LATIN);

// 言語コードの書き方の違いをまとめる（pt-BR → pt、zh-Hant → zh-TW、in → id など）
function normalize(code) {
  if (!code) return null;
  const c = String(code).trim().toLowerCase().replace('_', '-');
  if (c.startsWith('zh')) return 'zh-TW';
  const base = c.split('-')[0];
  if (base === 'in') return 'id';
  return PACKS[base] ? base : null;
}

function detect() {
  const q = normalize(new URLSearchParams(location.search).get('lang'));
  if (q) return q;
  try { const s = normalize(localStorage.getItem('ako-lang')); if (s) return s; } catch (e) { /* 保存不可 */ }
  for (const l of navigator.languages || [navigator.language]) { const n = normalize(l); if (n) return n; }
  return 'en';
}

export let lang = detect();
const pack = () => PACKS[lang];

// 文言を取り出す。{name} などは vars の値で置き換える
export function T(key, vars) {
  let s = pack().strings[key];
  if (s === undefined) s = en.strings[key];
  if (s === undefined) return key ?? '';
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}

// キャンバスに文字を描くときの書体
export function fontStack() {
  const f = fontOf(lang);
  return f ? `"${f[1]}", "Shippori Mincho", serif` : '"Shippori Mincho", serif';
}

function loadFont() {
  const f = fontOf(lang);
  document.body.style.setProperty('--font', fontStack());
  if (!f || document.getElementById('font-' + lang)) return;
  const link = document.createElement('link');
  link.id = 'font-' + lang; link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${f[0]}&display=swap`;
  document.head.appendChild(link);
}

export function applyStatic() {
  const p = pack();
  document.documentElement.lang = lang;
  document.documentElement.dir = p.dir || 'ltr';
  document.title = T('doc.title');
  for (const c of LANGS) document.body.classList.toggle('lang-' + c, c === lang);
  document.body.classList.toggle('en', lang !== 'ja'); // 日本語以外は字間を詰める
  loadFont();
  for (const [elId, html] of Object.entries(p.html)) {
    const el = document.getElementById(elId);
    if (el) el.innerHTML = html;
  }
  const pb = document.getElementById('pauseBtn'); if (pb) pb.setAttribute('aria-label', T('aria.pause'));
  const mb = document.getElementById('muteBtn'); if (mb) mb.setAttribute('aria-label', T('aria.sound'));
  const sel = document.getElementById('langSel');
  if (sel) {
    if (!sel.options.length) for (const c of LANGS) sel.add(new Option(PACKS[c].name, c));
    sel.value = lang;
  }
}

export function setLang(l) {
  const n = normalize(l);
  if (!n) return;
  lang = n;
  try { localStorage.setItem('ako-lang', n); } catch (e) { /* 保存不可 */ }
  applyStatic();
}
