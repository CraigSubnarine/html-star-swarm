// Renders icon.svg to the PNG sizes phones want: node tools/icons.js (NODE_PATH as for the playtest).
const { chromium } = require('playwright-core'), fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(), svg = fs.readFileSync(path.join(__dirname, '../icon.svg'), 'utf8');
  for (const s of [180, 192]) { const p = await b.newPage({ viewport: { width: s, height: s } }); await p.setContent(`<style>body{margin:0}svg{display:block;width:${s}px;height:${s}px}</style>${svg}`); await p.screenshot({ path: path.join(__dirname, `../icon-${s}.png`) }); }
  await b.close();
})();
