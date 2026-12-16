// 動作確認用：ヘッドレスで開いてエラーとフレーム時間を確認する
const { chromium, devices } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPad Pro 11 landscape'], deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const url = 'file://' + path.resolve(__dirname, '../index.html') + (process.argv[2] || '?seed=3&limit=6');
  await page.goto(url);
  await page.waitForTimeout(1500);
  for (let i = 0; i < 12; i++) {
    await page.touchscreen.tap(597, 120);
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(3000);
  const info = await page.evaluate(() => ({ level: D03.st.level, domeN: D03.st.domeN, burst: D03.st.burstCount, pile: D03.st.pile.length, vol: D03.water.volume, maxH: D03.water.maxH }));
  console.log(JSON.stringify(info));
  // フレーム時間
  const ft = await page.evaluate(() => new Promise((res) => {
    const ts = []; let n = 0; let last = performance.now();
    function f(t) { ts.push(t - last); last = t; if (++n < 90) requestAnimationFrame(f); else res(ts); }
    requestAnimationFrame(f);
  }));
  ft.sort((a, b) => a - b);
  console.log('frame ms median', ft[45].toFixed(1), 'p90', ft[80].toFixed(1));
  await page.screenshot({ path: process.argv[3] || '/tmp/claude-0/s/562199555734/scratchpad/smoke.png' });
  console.log('errors', errors);
  await browser.close();
})();
