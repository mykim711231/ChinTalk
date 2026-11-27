const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../dist');
const base = 'http://chintalk.test/ChinTalk/';
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html', '.svg': 'image/svg+xml' };
const samples = ['v1-01', 'v1-03', 'v2-09', 'v3-05', 'v4-15', 'v5-08', 'v6-07', 'v7-16', 'v8-11', 'v8-18'];
const lessonData = Array.from({ length: 8 }, (_, i) => JSON.parse(fs.readFileSync(path.join(root, `data/lessons-vol${i + 1}.json`), 'utf8'))).flat();

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const config of [
      { name: 'mobile', viewport: { width: 390, height: 844 }, fontSize: 'md' },
      { name: 'small-large-type', viewport: { width: 320, height: 740 }, fontSize: 'xl' },
      { name: 'tablet-basic', viewport: { width: 800, height: 1024 }, fontSize: 'md', userAgent: 'Mozilla/5.0 (Linux; Android 8.0; AGS2-L09) AppleWebKit/537.36 Chrome/138.0.0.0 Mobile Safari/537.36' },
    ]) {
      const context = await browser.newContext({ viewport: config.viewport, serviceWorkers: 'block', ...(config.userAgent ? { userAgent: config.userAgent } : {}) });
      await context.route('**/*', async route => {
        const url = new URL(route.request().url());
        const relative = url.pathname.slice('/ChinTalk/'.length) || 'index.html';
        const file = path.resolve(root, relative);
        if (!url.pathname.startsWith('/ChinTalk/') || !file.startsWith(root + path.sep)) return route.fulfill({ status: 404, body: '' });
        try { await route.fulfill({ contentType: mime[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) }); }
        catch { await route.fulfill({ status: 404, body: '' }); }
      });
      await context.addInitScript(fontSize => {
        localStorage.setItem('chintalk-settings', JSON.stringify({ version: 4, state: { onboarded: true, voiceMode: 'device', autoDownload: false, fontSize, installDismissedAt: Date.now() } }));
        window.__spoken = [];
        window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
        const events = new EventTarget();
        Object.defineProperty(window, 'speechSynthesis', { value: {
          getVoices: () => [{ name: 'Chinese', lang: 'zh-CN', localService: true }, { name: 'Korean', lang: 'ko-KR', localService: true }],
          addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events),
          cancel() {}, speak(u) { window.__spoken.push({ text: u.text, lang: u.lang }); setTimeout(() => u.onend?.(), 20); },
        } });
      }, config.fontSize);
      const page = await context.newPage();
      const errors = []; page.on('pageerror', error => errors.push(error.message));
      await page.clock.install();
      for (const id of samples) {
        await page.goto(`${base}#/lesson/${id}`);
        await page.getByRole('button', { name: '문법', exact: true }).click();
        const lesson = lessonData.find(l => l.id === id);
        await page.waitForFunction(count => document.querySelectorAll('.grammar-card').length === count, lesson.grammar.length);
        assert.equal(await page.locator('[data-grammar-note]').count(), lesson.grammar.length * 3, `${config.name}/${id}: all notes displayed`);
        assert.equal(await page.locator('[data-grammar-note][data-playback-line]').count(), 0, `${id}: notes never enter listening queue`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, `${config.name}/${id}: no horizontal overflow`);
        const hiddenNotes = await page.locator('[data-grammar-note]').evaluateAll(nodes => nodes.some(n => n.scrollHeight > n.clientHeight + 1 || getComputedStyle(n).display === 'none'));
        assert.equal(hiddenNotes, false, `${id}: explanatory text is not clipped`);
        if (id === 'v1-01') {
          await page.getByRole('button', { name: '문법 전체 듣기', exact: true }).click();
          await page.waitForFunction(() => window.__spoken.length > 0);
          const active = page.locator('[data-playback-line][aria-current="true"]');
          assert.equal(await active.count(), 1);
          assert.equal(await active.getAttribute('data-grammar-note'), null);
          for (let i = 0; i < 12; i++) await page.clock.runFor(1500);
          await page.getByRole('button', { name: '문법 전체 듣기', exact: true }).waitFor();
          const spoken = await page.evaluate(() => window.__spoken);
          assert.equal(spoken.length, 12, `${config.name}: 6 Chinese examples and 6 translations`);
          assert.equal(spoken[0].text, '你好。');
          assert.equal(spoken[1].lang, 'ko-KR');
          assert.equal(spoken.some(s => /^(핵심|문형|주의):/.test(s.text)), false);
          assert.equal(await page.locator('[data-playback-line][aria-current="true"]').count(), 0);
          if (process.env.GRAMMAR_SCREENSHOT && config.name === 'mobile') {
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.screenshot({ path: process.env.GRAMMAR_SCREENSHOT, fullPage: true });
          }
        }
      }
      assert.deepEqual(errors, []);
      await context.close();
      console.log(`PASS ${config.name}: 10 lessons across all 8 volumes, all notes visible, no overflow; grammar playback skips notes and preserves translations`);
    }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
