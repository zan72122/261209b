// 使い方: node shoot.js out.png [w h] [script...]  script: "step:秒" "tap:x,y" "drag:x,y;x,y;..." "shot:file"
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const args = process.argv.slice(2);
  const w = +(process.env.W || 1600), h = +(process.env.H || 1000), dpr = +(process.env.DPR || 1);
  const q = process.env.Q || '';
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  const p = await ctx.newPage();
  p.on('console', m => console.log('console:', m.text()));
  p.on('pageerror', e => console.log('ERR:', e.message, e.stack));
  await p.goto('file://' + path.resolve(__dirname, '../index.html') + q);
  await p.waitForFunction(() => window.__b14, null, { timeout: 60000 });
  await p.evaluate(() => window.__b14.pause());
  for (const a of args) {
    const [cmd, val] = a.split(/:(.*)/s);
    if (cmd === 'step') { const t0 = Date.now(); await p.evaluate(v => window.__b14.step(+v), val); console.log('step', val, Date.now() - t0, 'ms', await p.evaluate(() => JSON.stringify({ph: __b14.state.phase, t: __b14.state.t.toFixed(1), A: __b14.state.A.toFixed(2)}))); }
    else if (cmd === 'tap') { const [x, y] = val.split(',').map(Number); await p.evaluate(([x, y]) => window.__b14.tap(x, y), [x, y]); }
    else if (cmd === 'drag') { const pts = val.split(';').map(s => s.split(',').map(Number)); await p.evaluate(pts => window.__b14.drag(pts), pts); }
    else if (cmd === 'eval') { console.log(await p.evaluate(val)); }
    else if (cmd === 'shot') { await p.evaluate(() => window.__b14.render()); await p.screenshot({ path: val }); console.log('shot', val); }
  }
  await b.close();
})();
