// スクリーンショット撮影：node tools/shoot.js（games/d03 で実行）
// iPad Pro 11 (2020) 横向き相当で 開始時／操作中／変化後／待機時 を撮る
const { chromium, devices } = require('playwright');
const path = require('path');
(async () => {
  const out = path.resolve(__dirname, '../shots') + '/';
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPad Pro 11 landscape'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + path.resolve(__dirname, '../index.html') + '?seed=21&limit=15&fixres=1');
  const S = await page.evaluate(() => Math.min(innerWidth / 1100, innerHeight / 840));
  const W = (x, y) => page.evaluate(([x, y]) => [x, y], [x, y]);

  // 1) 開始時：ふちまで水がはられた直後
  await page.waitForTimeout(1500);
  await page.screenshot({ path: out + '01_start.png' });

  // 2) 操作中：1円玉をどんどん落として、水がもりあがっている
  for (let i = 0; i < 13; i++) {
    await page.touchscreen.tap(560 + (i % 4) * 22, 70 + (i % 3) * 25);
    await page.waitForTimeout(i < 12 ? 330 : 120);
  }
  await page.touchscreen.tap(450, 90);
  await page.waitForTimeout(380);
  await page.screenshot({ path: out + '02_playing.png' });

  // 3) 変化後：限界の1枚で決壊 → 机じゅう水びたし
  await page.waitForTimeout(900);
  await page.touchscreen.tap(600, 60);
  for (let k = 0; k < 60; k++) { if (await page.evaluate(() => !!D03.st.burst)) break; await page.waitForTimeout(40); }
  await page.waitForTimeout(1250);
  await page.screenshot({ path: out + '03_change.png' });

  // 3b) 痕跡：水たまり・ぬれ跡・流れた1円玉が残る
  await page.waitForTimeout(5200);
  await page.screenshot({ path: out + '03b_traces.png' });

  // 4) 待機時：しばらくさわらないと、ゆびのヒントが出る（コップは減ったまま→ピッチャーも誘う）
  for (let k = 0; k < 80; k++) {
    const h = await page.evaluate(() => D03.st.hint);
    if (h.a > 0.95 && (h.t % 2.8) > 0.85 && (h.t % 2.8) < 1.0) break;
    await page.waitForTimeout(60);
  }
  await page.screenshot({ path: out + '04_idle.png' });

  console.log('errors', errors.length ? errors : 'none');
  await browser.close();
})();
