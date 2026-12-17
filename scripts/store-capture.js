// Google Play 掲載画像の素材になるゲーム画面を撮る（縦 1080×1920、言語ごとに 6 場面）
//   1. ゲームをローカルで配信する：python3 -m http.server 8765
//   2. node scripts/store-capture.js [ja,en,...] [http://localhost:8765/]
// 出力：docs/store/play-src/<言語>_1.jpg〜_6.jpg（タイトル／二人斬り／赤い刀／強敵／吉良／吉良を斬る）
// このあと node scripts/store-images.js で見出しを付けた掲載画像にする
'use strict';
const { chromium } = require('playwright');
const path = require('path');

const OUT = path.resolve(__dirname, '../docs/store/play-src');
const ALL = ['ja', 'en', 'es', 'pt', 'de', 'fr', 'it', 'ko', 'zh-TW', 'id', 'ru', 'vi', 'tr', 'th', 'ar'];
const langs = (process.argv[2] || ALL.join(',')).split(',').filter(Boolean);
const BASE = process.argv[3] || 'http://localhost:8765/index.html';

async function capture(b, lang) {
  const p = await b.newPage({ viewport: { width: 405, height: 720 }, deviceScaleFactor: 1080 / 405 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  // 時計を止められるようにして、斬撃の軌跡などの一瞬を撮る
  await p.addInitScript(() => {
    const rn = performance.now.bind(performance); window.__fz = null;
    performance.now = () => (window.__fz ?? rn());
    try { localStorage.setItem('ako-rank', '[]'); localStorage.removeItem('ako-lang'); } catch (e) { /* 保存不可 */ }
  });
  await p.goto(`${BASE}?lang=${lang}`, { timeout: 300000 });
  await p.waitForSelector('#title.show', { timeout: 300000 });
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => {
    const A = window.__ako;
    window.S = {
      hold() { A.enemies().forEach((e) => { if (!e.ally) e.wait = 99; }); A.G.attackCD = 99; },
      kill(e) { e.alive = false; e.state = 'dead'; e.ch.die('down', 1); },
      // idx 番目の戦いの場所まで進める（途中の敵は倒しておく）
      goto(idx) {
        for (let i = 0; i < 3000; i++) {
          A.sim(0.1);
          const G = A.G;
          if (G.state === 'dead') return 'dead';
          if (G.state === 'fight' && G.stopIdx === idx) return 'ok';
          if (G.state === 'fight') A.enemies().forEach((e) => { if (e.alive && !e.ally) S.kill(e); });
          if (G.state === 'fight' || G.state === 'event') S.hold();
        }
        return 'timeout ' + A.G.state + A.G.stopIdx;
      },
      // 画面に映っている敵（近い順）
      vis() {
        const out = [];
        for (const e of A.enemies()) {
          if (!e.alive || e.ally || e.state === 'wait') continue;
          e.ch.root.updateMatrixWorld(true);
          const s = A.screenOf(e.ch.chestWorld(new A.player.pos.constructor()));
          if (s.z < 1 && s.x > 20 && s.x < innerWidth - 20 && s.y > 60 && s.y < innerHeight - 40) out.push({ e, x: s.x, y: s.y, d: e.ch.pos.distanceTo(A.player.pos) });
        }
        return out.sort((a, b) => a.d - b.d);
      },
      // 早送りで積み重なった得点の表示を消す
      clearPopups() { A.popups.length = 0; },
      freeze(t) { window.__fz = t; },
      thaw() { window.__fz = null; document.getAnimations().forEach((a) => a.play()); },
    };
  });
  const frames = async (n = 3) => { for (let i = 0; i < n; i++) await p.evaluate(() => new Promise((r) => requestAnimationFrame(r))); };
  const shot = async (n) => {
    await frames(3);
    await p.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
    await p.screenshot({ path: path.join(OUT, `${lang}_${n}.jpg`), type: 'jpeg', quality: 92, timeout: 300000 });
    await p.evaluate(() => S.thaw());
  };

  await shot(1); // タイトル

  await p.evaluate(() => document.getElementById('startBtn').click());
  // 前庭：二人斬り
  await p.evaluate(() => { S.goto(0); S.hold(); window.__ako.sim(2.2); S.hold(); S.clearPopups(); });
  await p.evaluate(() => {
    const v = S.vis(); if (!v.length) return;
    const a = v[0], b = v.find((o) => o !== a && Math.abs(o.y - a.y) < 90) || null;
    v.forEach((o) => { o.e.hp = 1; if (o.e.guard !== null) o.e.guard = Math.PI / 2; });
    const t0 = performance.now();
    if (b) {
      const dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy), ux = dx / n, uy = dy / n;
      window.__ako.swipe(a.x - ux * 90, a.y - uy * 90, b.x + ux * 90, b.y + uy * 90, 90);
    } else window.__ako.swipe(a.x - 130, a.y + 10, a.x + 130, a.y - 10, 90);
    S.hold(); window.__ako.sim(0.2, 1 / 60); S.freeze(t0 + 160);
  });
  await shot(2);

  // 槍の間：振りかぶって赤く光る刀と「受」の点線
  await p.evaluate(() => {
    const A = window.__ako;
    S.goto(2); S.hold(); A.sim(2.0); S.hold(); S.clearPopups();
    const v = S.vis(); if (!v.length) return;
    const e = (v.find((o) => !o.e.ty.thrust) || v[0]).e;
    e.wait = 0; A.G.attackCD = 0; e.feint = false;
    A.sim(0.05); A.G.attackCD = 99;
    if (e.state !== 'windup') return;
    e.feint = false;
    A.sim(e.windup * 0.55, 1 / 60);
    S.freeze(performance.now());
  });
  await shot(3);

  // 強敵の登場
  await p.evaluate(() => { S.goto(6); S.hold(); window.__ako.sim(1.6); S.hold(); S.clearPopups(); S.freeze(performance.now()); });
  await shot(4);

  // 吉良
  await p.evaluate(() => {
    const A = window.__ako;
    for (let i = 0; i < 4000; i++) {
      A.sim(0.1);
      if (A.G.state === 'fight') A.enemies().forEach((e) => { if (e.alive && !e.ally) S.kill(e); });
      S.hold();
      if (A.G.state === 'kira' || A.G.state === 'dead') break;
    }
    A.sim(0.6); S.clearPopups();
    const k = A.kira(); k.ch.root.updateMatrixWorld(true);
    window.__k = A.screenOf(k.ch.chestWorld(new A.player.pos.constructor()));
    S.freeze(performance.now());
  });
  await shot(5);

  // 吉良を斬る（白い閃光は弱めて、斬った瞬間が見えるようにする）
  await p.evaluate(() => {
    const A = window.__ako, s = window.__k; S.thaw(); S.clearPopups();
    const t0 = performance.now();
    A.swipe(s.x + 110, s.y - 120, s.x - 110, s.y + 120, 90);
    A.sim(0.25, 1 / 60);
    if (A.G.whiteFlash > 0.12) A.G.whiteFlash = 0.12;
    S.freeze(t0 + 170);
  });
  await shot(6);
  await p.close();
  return errs;
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const lang of langs) {
    const errs = await capture(b, lang);
    console.log('ok', lang, errs.length ? 'errors: ' + errs.slice(0, 3).join(' / ') : '');
  }
  await b.close();
})();
