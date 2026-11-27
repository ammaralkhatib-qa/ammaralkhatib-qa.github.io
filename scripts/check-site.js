// Browser checks with Playwright (Chromium) against a local server:
//  - every page loads with no console errors, page errors or failed requests
//  - basic accessibility hygiene: lang, one h1, alt text, labelled buttons, unique ids
//  - theme toggle switches and is remembered after a reload
//  - mobile menu opens, closes with Escape and returns focus
//  - unknown URLs get the 404 page
// With --screenshots it also saves desktop and mobile shots (light and dark) to docs/.
const path = require('path');
const { chromium } = require('playwright');
const { start, ROOT } = require('./serve');

const PAGES = [
  '/',
  '/projects/crm-testing-suite.html',
  '/projects/playwright-e2e-framework.html',
  '/projects/selenium-pytest-framework.html',
  '/projects/bdd-playwright-cucumber.html',
  '/projects/mobile-testing-appium.html',
  '/projects/api-testing-postman.html',
  '/projects/sql-data-validation.html',
  '/projects/manual-testing-case-study.html',
  '/projects/qa-playbook.html',
  '/projects/testing-with-generative-ai.html',
  '/projects/conversational-ai-testing.html',
  '/404.html',
];
// Requests allowed to fail: the owner's photo is added later; until then the page shows initials.
const OPTIONAL_REQUESTS = [/\/assets\/img\/profile\.jpg$/];
const isOptional = (url) => OPTIONAL_REQUESTS.some((re) => re.test(url));

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

const failures = [];
let passed = 0;
function check(condition, message) {
  if (condition) passed++;
  else failures.push(message);
}

// expectMissing: a URL whose 404 is the point of the test (Chromium logs it as a console error).
function watch(page, label, expectMissing = '') {
  page.on('console', (msg) => {
    const source = msg.location().url || '';
    if (msg.type() !== 'error' || isOptional(source) || (expectMissing && source === expectMissing)) return;
    failures.push(`${label}: console error: ${msg.text()}`);
  });
  page.on('pageerror', (err) => failures.push(`${label}: page error: ${err.message}`));
  page.on('requestfailed', (req) => {
    if (!isOptional(req.url())) failures.push(`${label}: request failed: ${req.url()}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && res.request().resourceType() !== 'document' && !isOptional(res.url())) {
      failures.push(`${label}: HTTP ${res.status()} for ${res.url()}`);
    }
  });
}

async function a11yHygiene(page, label) {
  const report = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
    const unlabeled = [...document.querySelectorAll('button, a')].filter((el) => {
      const name = (el.getAttribute('aria-label') || el.textContent || '').trim();
      return !name;
    });
    return {
      lang: document.documentElement.lang,
      h1: document.querySelectorAll('h1').length,
      imgNoAlt: [...document.querySelectorAll('img')].filter((img) => !img.hasAttribute('alt')).length,
      unlabeled: unlabeled.length,
      dupIds: ids.filter((id, i) => ids.indexOf(id) !== i),
      title: document.title,
      description: document.querySelector('meta[name="description"]')?.content || '',
    };
  });
  check(report.lang === 'en', `${label}: <html lang> should be "en"`);
  check(report.h1 === 1, `${label}: expected exactly one <h1>, found ${report.h1}`);
  check(report.imgNoAlt === 0, `${label}: ${report.imgNoAlt} image(s) without alt`);
  check(report.unlabeled === 0, `${label}: ${report.unlabeled} link/button(s) without an accessible name`);
  check(report.dupIds.length === 0, `${label}: duplicate ids ${report.dupIds.join(', ')}`);
  check(report.title.length > 0, `${label}: missing <title>`);
  check(report.description.length > 0, `${label}: missing meta description`);
}

async function main() {
  const takeShots = process.argv.includes('--screenshots');
  const server = await start(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();

  try {
    // 1. Every page: loads cleanly and passes the hygiene checks.
    for (const url of PAGES) {
      const context = await browser.newContext({ viewport: DESKTOP });
      const page = await context.newPage();
      watch(page, url);
      const res = await page.goto(base + url, { waitUntil: 'load' });
      check(res.status() === 200, `${url}: HTTP ${res.status()}`);
      await a11yHygiene(page, url);
      await context.close();
    }

    // 2. Unknown URL is served the 404 page.
    {
      const context = await browser.newContext({ viewport: DESKTOP });
      const page = await context.newPage();
      const missing = `${base}/projects/does-not-exist.html`;
      watch(page, '404', missing);
      const res = await page.goto(missing);
      check(res.status() === 404, `unknown URL: expected HTTP 404, got ${res.status()}`);
      check(await page.getByRole('heading', { level: 1, name: 'This page could not be found' }).isVisible(), 'unknown URL: 404 heading not shown');
      await context.close();
    }

    // 3. Theme toggle switches the theme and the choice survives a reload.
    {
      const context = await browser.newContext({ viewport: DESKTOP, colorScheme: 'light' });
      const page = await context.newPage();
      watch(page, 'theme');
      await page.goto(base + '/');
      const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      const lightBg = await bg();
      await page.getByRole('button', { name: 'Switch to dark theme' }).click();
      check(await page.locator('html').getAttribute('data-theme') === 'dark', 'theme: toggle did not set data-theme="dark"');
      check(await bg() !== lightBg, 'theme: background did not change after toggle');
      await page.reload();
      check(await page.locator('html').getAttribute('data-theme') === 'dark', 'theme: dark choice not remembered after reload');
      check(await page.getByRole('button', { name: 'Switch to light theme' }).isVisible(), 'theme: toggle label not updated');
      await context.close();
    }

    // 4. Mobile menu: opens, closes with Escape and returns focus to the button.
    {
      const context = await browser.newContext({ viewport: MOBILE, hasTouch: true, isMobile: true });
      const page = await context.newPage();
      watch(page, 'menu');
      await page.goto(base + '/');
      const menuButton = page.getByRole('button', { name: 'Open menu' });
      const nav = page.getByRole('navigation', { name: 'Main' });
      check(!(await nav.isVisible()), 'menu: nav should be hidden on mobile before opening');
      await menuButton.click();
      check(await nav.isVisible(), 'menu: nav not visible after opening');
      check(await page.getByRole('button', { name: 'Close menu' }).getAttribute('aria-expanded') === 'true', 'menu: aria-expanded not true');
      await page.keyboard.press('Escape');
      check(!(await nav.isVisible()), 'menu: Escape did not close the nav');
      check(await page.evaluate(() => document.activeElement?.classList.contains('menu-toggle')), 'menu: focus not returned to the menu button');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(overflow <= 0, `menu: page scrolls horizontally on mobile by ${overflow}px`);
      await context.close();
    }

    // 5. Keyboard: first Tab lands on the skip link, which moves focus to main content.
    {
      const context = await browser.newContext({ viewport: DESKTOP });
      const page = await context.newPage();
      await page.goto(base + '/');
      await page.keyboard.press('Tab');
      check(await page.evaluate(() => document.activeElement?.classList.contains('skip-link')), 'keyboard: first Tab is not the skip link');
      await context.close();
    }

    // 6. Scroll reveal shows content once it enters the viewport.
    {
      const context = await browser.newContext({ viewport: DESKTOP });
      const page = await context.newPage();
      await page.goto(base + '/');
      const lastCard = page.locator('.project-card').last();
      await lastCard.scrollIntoViewIfNeeded();
      await page.waitForTimeout(800);
      check(await lastCard.evaluate((el) => getComputedStyle(el).opacity === '1'), 'reveal: last project card still hidden after scrolling to it');
      await context.close();
    }

    // 7. Screenshots for the README.
    if (takeShots) {
      const shots = [
        ['desktop', DESKTOP, false],
        ['mobile', MOBILE, true],
      ];
      for (const [device, viewport, isMobile] of shots) {
        for (const scheme of ['light', 'dark']) {
          const context = await browser.newContext({ viewport, isMobile, hasTouch: isMobile, colorScheme: scheme, reducedMotion: 'reduce', deviceScaleFactor: isMobile ? 2 : 1 });
          const page = await context.newPage();
          await page.goto(base + '/');
          await page.screenshot({ path: path.join(ROOT, 'docs', `home-${device}-${scheme}.png`), fullPage: true });
          await page.screenshot({ path: path.join(ROOT, 'docs', `hero-${device}-${scheme}.png`) });
          if (device === 'desktop') {
            await page.goto(base + '/projects/playwright-e2e-framework.html');
            await page.screenshot({ path: path.join(ROOT, 'docs', `case-study-${device}-${scheme}.png`) });
          }
          await context.close();
        }
      }
      console.log('Screenshots saved to docs/');
    }
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`Checks passed: ${passed}`);
  failures.forEach((f) => console.log(`FAIL  ${f}`));
  console.log(failures.length ? `\n${failures.length} problem(s) found.` : '\nAll browser checks passed.');
  process.exitCode = failures.length ? 1 : 0;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
