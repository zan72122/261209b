const { chromium } = require('playwright');
(async () => {
  const [,, page_, out, w, h] = process.argv;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: +(w||1600), height: +(h||1000) } });
  p.on('console', m => console.log('console:', m.text()));
  p.on('pageerror', e => console.log('ERR:', e.message));
  await p.goto('file://' + require('path').resolve(__dirname, page_));
  await p.waitForFunction(() => document.title === 'done', null, { timeout: 60000 });
  await p.screenshot({ path: out });
  await b.close();
})();
