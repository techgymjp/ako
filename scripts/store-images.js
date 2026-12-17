// Google Play 掲載画像を 15 言語分つくる（Playwright で HTML を描いて撮る）
//   node scripts/store-images.js [ja-JP,en-US,...]
// 入力：docs/store/play-src/（ゲーム画面の素材 <言語>_1〜6.jpg、feature-bg.jpg、text.json）
//       ゲーム画面の素材は node scripts/store-capture.js で撮る
// 出力：docs/store/play/<言語>/screenshots/1.jpg〜6.jpg（1080×1920）、feature-graphic.png（1024×500）
// 各言語の掲載画像には、その言語で表示したゲーム画面を使う
'use strict';
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'docs/store/play-src');
const OUT = path.join(ROOT, 'docs/store/play');
const TEXT = JSON.parse(fs.readFileSync(path.join(SRC, 'text.json'), 'utf8'));
const only = (process.argv[2] || '').split(',').filter(Boolean);

// 言語ごとのフォント（Google Fonts）。どれもその文字を正しく描ける Noto 系（日本語だけ明朝の Shippori）
const FONT = {
  'ja-JP': ['Shippori+Mincho:wght@800', "'Shippori Mincho'"],
  'ko-KR': ['Noto+Serif+KR:wght@900', "'Noto Serif KR'"],
  'zh-TW': ['Noto+Serif+TC:wght@900', "'Noto Serif TC'"],
  th: ['Noto+Serif+Thai:wght@800', "'Noto Serif Thai'"],
  ar: ['Noto+Naskh+Arabic:wght@700', "'Noto Naskh Arabic'"],
};
const LATIN = ['Noto+Serif:wght@800', "'Noto Serif'"]; // ラテン文字・キリル文字・ベトナム語・トルコ語
const fontOf = (l) => FONT[l] || LATIN;
const b64 = (f) => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64');
// 単語の途中では折り返さない。区切り（句読点・コロン・縦棒・空白）の後でだけ折り返せるようにする
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/([、，。：｜:,])/g, '$1<wbr>');
// タイ語は辞書にない外来語（แอ็กชัน など）を途中で折り返すので、空白で区切った語ごとに折り返しを禁止する
const escL = (lang, s) => (lang === 'th' ? s.split(' ').map((w) => `<span style="white-space:nowrap">${esc(w)}</span>`).join(' ') : esc(s));

// 文字が枠に収まるまで小さくする（最大 maxLines 行）
const FIT = `function fit(el, max, min, maxLines){
  let s = max; el.style.fontSize = s + 'px';
  const lh = () => parseFloat(getComputedStyle(el).lineHeight);
  while (s > min && (el.scrollWidth > el.clientWidth + 1 || el.offsetHeight > lh() * maxLines + 2)) { s -= 2; el.style.fontSize = s + 'px'; }
}`;

function shotHtml(lang, img, cap) {
  const [gf, fam] = fontOf(lang);
  const rtl = lang === 'ar';
  return `<!doctype html><html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=${gf}&display=block" rel="stylesheet">
<style>
html,body{margin:0;width:1080px;height:1920px;overflow:hidden}
body{background:radial-gradient(ellipse at 50% 0%,#5a1410 0%,#1a0806 45%,#05070d 100%);color:#fff;text-align:center;font-family:${fam},serif}
.cap{position:absolute;left:50px;right:50px;top:40px;height:250px;display:flex;align-items:center;justify-content:center}
h1{margin:0;width:100%;font-weight:800;line-height:1.2;text-shadow:0 0 30px rgba(220,40,30,.6),0 4px 0 #000;word-break:keep-all;overflow-wrap:normal}
.shot{position:absolute;left:50%;top:330px;width:860px;transform:translateX(-50%);border-radius:28px;
  box-shadow:0 0 0 6px #d8b25a,0 0 0 10px #000,0 30px 80px rgba(0,0,0,.8)}
.shot img{display:block;width:100%;border-radius:28px}
</style></head><body>
<div class="cap"><h1 id="h">${escL(lang, cap)}</h1></div>
<div class="shot"><img src="${img}"></div>
<script>${FIT}</script></body></html>`;
}

function featureHtml(lang, t) {
  const [gf, fam] = fontOf(lang);
  const rtl = lang === 'ar';
  return `<!doctype html><html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=${gf}&display=block" rel="stylesheet">
<style>
html,body{margin:0;width:1024px;height:500px;overflow:hidden;background:#05070d}
.bg{position:absolute;inset:0;background:url(${b64(path.join(SRC, 'feature-bg.jpg'))}) 170px 58%/122% auto no-repeat;filter:brightness(1.55) contrast(1.08) saturate(1.1)}
.sh{position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,7,13,.96) 0%,rgba(5,7,13,.85) 34%,rgba(5,7,13,.1) 66%,rgba(5,7,13,0) 100%),
  radial-gradient(ellipse at 15% 50%,rgba(120,20,15,.45),rgba(0,0,0,0) 60%)}
.t{position:absolute;left:56px;top:50%;width:540px;transform:translateY(-50%);font-family:${fam},serif;color:#fff;text-align:start;direction:${rtl ? 'rtl' : 'ltr'}}
h1{margin:0;font-weight:800;line-height:1.18;text-shadow:0 0 26px rgba(220,40,30,.8),3px 3px 0 #b3261e;word-break:keep-all;overflow-wrap:normal}
p{margin:20px 0 0;font-weight:800;font-size:24px;color:#e8d3a4;border-top:2px solid #b3261e;padding-top:14px;line-height:1.4}
</style></head><body><div class="bg"></div><div class="sh"></div>
<div class="t"><h1 id="h">${escL(lang, t.title)}</h1><p id="p">${escL(lang, t.tagline)}</p></div>
<script>${FIT}</script></body></html>`;
}

(async () => {
  const b = await chromium.launch();
  const langs = Object.keys(TEXT).filter((k) => !k.startsWith('_') && (!only.length || only.includes(k)));
  for (const lang of langs) {
    const t = TEXT[lang];
    const dir = path.join(OUT, lang, 'screenshots');
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const src = lang.startsWith('zh') ? 'zh-TW' : lang.split('-')[0]; // ja-JP → ja、es-419 → es など
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    for (let i = 0; i < t.caps.length; i++) {
      await p.setContent(shotHtml(lang, b64(path.join(SRC, `${src}_${i + 1}.jpg`)), t.caps[i]), { waitUntil: 'networkidle' });
      await p.evaluate(async () => { await document.fonts.ready; fit(document.getElementById('h'), 92, 40, 2); });
      await p.screenshot({ path: path.join(dir, `${i + 1}.jpg`), type: 'jpeg', quality: 90 });
    }
    await p.close();
    const f = await b.newPage({ viewport: { width: 1024, height: 500 } });
    await f.setContent(featureHtml(lang, t), { waitUntil: 'networkidle' });
    await f.evaluate(async () => { await document.fonts.ready; fit(document.getElementById('h'), 74, 30, 3); fit(document.getElementById('p'), 24, 16, 2); });
    await f.screenshot({ path: path.join(OUT, lang, 'feature-graphic.png') });
    await f.close();
    console.log('ok', lang, t.caps.length, '枚 + feature-graphic');
  }
  await b.close();
})();
