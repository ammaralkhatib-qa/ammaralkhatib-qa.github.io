// Renders the social preview image (1200x630) and the Apple touch icon (180x180)
// with headless Chromium. Run after changing scripts/og-card.html or the favicon.
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const { ROOT } = require('./serve');

(async () => {
  const browser = await chromium.launch();
  try {
    const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await og.goto(pathToFileURL(path.join(__dirname, 'og-card.html')).href);
    await og.screenshot({ path: path.join(ROOT, 'assets/img/og.png') });

    const icon = await browser.newPage({ viewport: { width: 180, height: 180 } });
    const svg = fs.readFileSync(path.join(ROOT, 'assets/img/favicon.svg'), 'utf8')
      .replace('<svg ', '<svg width="180" height="180" ');
    await icon.setContent(`<style>html,body{margin:0;background:#0f766e}svg{display:block}</style>${svg}`);
    await icon.screenshot({ path: path.join(ROOT, 'assets/img/apple-touch-icon.png') });
    console.log('Wrote assets/img/og.png and assets/img/apple-touch-icon.png');
  } finally {
    await browser.close();
  }
})();
