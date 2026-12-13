// npm run build && PORT=4998 npm start  (in another terminal)
// CHROME=/path/to/chromium node scripts/final/observing.mjs
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const url = 'http://localhost:4998/#/';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--no-sandbox'],
});
const errors = [];
const polaris = 'sky?target=star%3A11734';
const ready = async (width, height, graphics) => {
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewport({ width, height, hasTouch: width < 1000, isMobile: width < 1000 });
  await page.evaluateOnNewDocument((graphics) => {
    localStorage.setItem(
      'starhop.settings.v1',
      JSON.stringify({ state: { locationChosen: true, tourSeen: true }, version: 2 }),
    );
    const ctx = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (graphics === 'none' || (graphics === 'basic' && type === 'webgl2')) return null;
      return ctx.call(this, type, ...args);
    };
  }, graphics);
  return page;
};
try {
  for (const [w, h] of [
    [320, 568],
    [360, 740],
    [390, 844],
    [844, 390],
    [1366, 860],
  ]) {
    const p = await ready(w, h, 'basic');
    await p.goto(url + polaris);
    await p.waitForSelector('.target-title');
    await p.waitForSelector('[data-basic=true]');
    assert.match(await p.$eval('.target-title', (el) => el.innerText), /Polaris/);
    const bad = await p.evaluate(() => {
      const controls = document.querySelectorAll(
        '.sky-options,.ex-search-input,.app-settings button,.ex-time-main button,.target .btn',
      );
      return Array.from(controls)
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.width > 0 &&
            r.height > 0 &&
            !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          );
        })
        .map((el) => el.className + ' ' + el.innerText);
    });
    assert.deepEqual(bad, [], 'Obstructed controls at ' + w + 'x' + h + ': ' + bad);
    console.log('Basic chart and controls OK', w, h);
    await p.close();
  }
  const noMap = await ready(320, 568, 'none');
  await noMap.goto(url + polaris);
  await noMap.waitForSelector('.map-error button');
  assert.match(await noMap.$eval('.map-error', (el) => el.innerText), /Polaris/);
  await noMap.goto(url + 'tonight');
  await noMap.waitForSelector('.planner');
  await noMap.waitForSelector('.map-error');
  await noMap.close();
  console.log('Text recovery OK');
  const p = await ready(390, 844, 'basic');
  await p.goto(url + 'tonight');
  await p.waitForSelector('.journal button:not(:disabled)');
  await p.click('.journal button');
  await p.waitForFunction(() => document.body.innerText.includes('Available offline'), { timeout: 30000 });
  const files = await p.evaluate(async () =>
    (await (await caches.open((await caches.keys()).find((k) => k.startsWith('starhop-field-')))).keys()).map(
      (r) => r.url,
    ),
  );
  assert(files.some((path) => path.endsWith('index.html')));
  assert(!files.some((path) => /\/(api|auth)\//.test(path)));
  const session = await p.createCDPSession();
  await session.send('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  });
  await p.reload();
  await p.waitForSelector('.planner');
  await p.goto(url + polaris + '&t=2026-12-14T02%3A30%3A00.000Z');
  await p.waitForSelector('.target .field-row a');
  await p.click('.target .field-row a');
  await p.waitForSelector('.hop-current');
  for (let i = 0; i < 3; i++) await p.click('.hop-current .btn--primary');
  await p.click('.hop-current a.btn--primary');
  await p.waitForSelector('.qz-hop .sky-root');
  assert.match(await p.$eval('.qz-prompt-main', (el) => el.innerText), /Polaris/);
  await p.click('[data-testid=show-me]');
  await p.waitForSelector('.qz-next');
  await p.click('.qz-next');
  await p.waitForSelector('.mcq-choice');
  await p.click('.mcq-choice');
  await p.waitForSelector('.qz-next');
  await p.click('.qz-next');
  await p.waitForSelector('.qz-summary .field-row a');
  await p.click('.qz-summary .field-row a');
  await p.waitForSelector('.target');
  assert(p.url().includes('target=star%3A11734&t='));
  assert.deepEqual(errors, []);
  console.log('Offline guide, quiz and return to the selected time OK');
} finally {
  await browser.close();
}
