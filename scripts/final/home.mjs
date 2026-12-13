// Run against the production build locally on port 4998. Account responses are mocked only in the test browser.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--no-sandbox'],
});
const errors = [];
const url = 'http://localhost:4998/#/';
try {
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
    [320, 568],
    [768, 1024],
    [1024, 768],
    [375, 812],
    [430, 932],
  ]) {
    const page = await browser.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewport({ width, height, isMobile: width < 900, hasTouch: width < 900 });
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      if (req.url().endsWith('/api/me'))
        return req.respond({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ enabled: true, providers: ['email'], user: null }),
        });
      return req.continue();
    });
    await page.goto(url);
    await page.waitForSelector('.landing .navjoin[href*="signup"]');
    await page.evaluate(() => document.fonts.ready);
    const shot = async (name) => {
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + width + name + '.png' });
    };
    await shot('hero');
    const css = await page.evaluate(() => ({
      overflow: document.querySelector('.landing').scrollWidth > innerWidth,
      video: document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"'),
    }));
    assert.equal(css.overflow, false);
    for (let k = 0; k < 3; k++) {
      const labels = await page.$$eval('.starName span', (els) =>
        els.map((el) => {
          const { left, right, top, bottom } = el.getBoundingClientRect();
          return [el.innerText, Math.round(left), Math.round(right), Math.round(top), Math.round(bottom)];
        }),
      );
      for (const [star, left, right] of labels) if (left < 0 || right > width) errors.push([width, star, left, right]);
      if (k === 0) {
        await page.click('.starName span');
        await page.waitForSelector('dialog[open] .article');
        assert.match(await page.$eval('.article .primary', (a) => a.href), /sky\?target=star%3A/);
        await page.keyboard.press('Escape');
        await page.waitForSelector('dialog', { hidden: true });
      }
      await page.click('[aria-label="Next constellation"]');
    }
    if (width < 740) {
      await page.click('.hamburger');
      await page.waitForSelector('.mobileLinks a.signin', { visible: true });
      await page.click('#close');
    }
    if ([390, 1440].includes(width)) {
      for (const sel of ['tonightScene', 'hopScene', 'nebulaScene', 'mythScene', 'quizScene', 'courseScene', 'tourEnd']) {
        await page.$eval('.' + sel, (el) => el.scrollIntoView({ block: 'center' }));
        if (sel === 'tonightScene') {
          await page.click('.views button:last-child');
          assert.equal(await page.$eval('.views button:last-child', (e) => e.getAttribute('aria-pressed')), 'true');
          if (css.video) {
            await page.waitForFunction(() => document.querySelector('.viewer video')?.currentTime > 0);
            await page.click('.viewer .playDemo');
            await page.waitForFunction(() => document.querySelector('.viewer video').paused);
            await page.click('.viewer .playDemo');
          }
        }
        if (sel === 'hopScene') {
          for (let i = 1; i <= 2; i++) {
            await page.click('.hopGuide button.primary');
            await page.waitForSelector('#hopChart[data-stage="' + i + '"]');
          }
          assert.match(await page.$eval('.hopGuide p', (p) => p.innerText), /Sirius/);
        }
        if (sel === 'courseScene') {
          assert.equal((await page.$$('.modules details')).length, 8);
          await page.click('.modules details:nth-child(2) summary');
          await page.waitForSelector('.modules details:nth-child(2)[open] a', { visible: true });
        }
        await shot(sel);
      }
    }
    await page.click('.pitch .primary');
    await page.waitForSelector('.pf-signin input[type="email"]');
    assert.match(page.url(), /mode=signup/);
    assert.match(page.url(), /return=%2Ftonight/);
    await page.goBack();
    await page.waitForSelector('.nightHero');
    console.log('Passed', width, css);
    await page.close();
  }
  const member = await browser.newPage();
  member.on('pageerror', (e) => errors.push(e.message));
  await member.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await member.setRequestInterception(true);
  member.on('request', (req) => {
    const path = new URL(req.url()).pathname;
    const json = (body) => req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (path === '/api/me')
      return json({ enabled: true, providers: ['email'], user: { id: 'home-test', name: 'Test', provider: 'email' } });
    if (path.startsWith('/api/state')) return json({ stores: {} });
    return req.continue();
  });
  await member.goto(url);
  await member.waitForSelector('footer a[href="#/profile"]', { timeout: 6000 });
  assert.equal(await member.$('.landing a[href*="signup"]'), null);
  assert.equal(await member.$eval('.pitch .primary', (a) => a.hash), '#/tonight');
  await member.$eval('.viewer', (el) => el.scrollIntoView({ block: 'center' }));
  await member.waitForFunction(() => document.querySelector('.viewer').getBoundingClientRect().top < innerHeight);
  assert.equal(await member.$eval('.viewer video', (el) => el.paused), true);
  await member.click('.pitch .primary');
  await member.waitForFunction(() => location.hash === '#/tonight');
  console.log('Signed-in navigation and reduced motion OK');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
