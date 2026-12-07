// @ts-nocheck
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../dist');
const base = 'http://chintalk.test/ChinTalk/';
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html', '.svg': 'image/svg+xml' };
const lesson = JSON.parse(fs.readFileSync(path.join(root, 'data/lessons-vol5.json'), 'utf8'))
  .find(({ text }) => text[0]?.phrases?.length > 1);
const verse = lesson.text[0];
const chars = [...verse.zh];
const first = chars.slice(0, verse.phrases[0]).join('');
const second = chars.slice(verse.phrases[0], verse.phrases[1]).join('');

async function main() {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  const browser = await chromium.launch({ headless: true, executablePath });
  try {
    const context = await browser.newContext({ viewport: { width: 320, height: 720 }, serviceWorkers: 'block' });
    const failOnce = new Set(['data/lessons-meta.json', 'data/lessons-vol5.json']);
    await context.route('**/*', async (route) => {
      const url = route.request().url();
      if (!url.startsWith(base)) return route.fulfill({ status: 404, body: '' });
      const relative = new URL(url).pathname.slice('/ChinTalk/'.length) || 'index.html';
      if (failOnce.delete(relative)) return route.fulfill({ status: 503, body: '' });
      const file = path.resolve(root, relative);
      if (!file.startsWith(root + path.sep)) return route.fulfill({ status: 404, body: '' });
      try { await route.fulfill({ contentType: mime[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) }); }
      catch { await route.fulfill({ status: 404, body: '' }); }
    });
    await context.addInitScript(`
      if (!localStorage.getItem('chintalk-settings')) {
        localStorage.setItem('chintalk-settings', JSON.stringify({ version: 7, state: {
          onboarded: true, voiceMode: 'device', autoDownload: false, koVoice: false, ttsRate: 1,
          passiveChunk: true, autoLevelRate: true, installDismissedAt: Date.now(),
        } }));
      }
      window.spoken = [];
      window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
      const voices = new EventTarget();
      Object.defineProperty(window, 'speechSynthesis', { value: {
        getVoices: () => [{ name: 'Chinese', lang: 'zh-CN', voiceURI: 'local', localService: true }],
        addEventListener: voices.addEventListener.bind(voices), removeEventListener: voices.removeEventListener.bind(voices),
        cancel() {}, speak(utterance) { window.spoken.push(utterance); utterance.onstart?.(); },
      } });
    `);
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(base + '#/passive?id=' + lesson.id);
    await page.getByRole('button', { name: '교재 다시 불러오기' }).click();
    const sequential = page.getByRole('radio', { name: '순차' });
    await sequential.focus();
    await page.keyboard.press('ArrowLeft');
    assert.ok(await page.getByRole('radio', { name: '한 과 반복' }).isChecked());
    const selection = page.getByRole('combobox', { name: '재생할 과' });
    assert.equal(await selection.inputValue(), lesson.id);

    const play = page.getByRole('button', { name: '재생', exact: true });
    await play.click();
    await page.getByRole('status').filter({ hasText: '과 내용을 불러오지 못했어요.' }).waitFor();
    await play.click();
    await page.waitForFunction(() => window.spoken.length === 1);
    assert.deepEqual(await page.evaluate(() => {
      const [{ text, rate }] = window.spoken;
      return { text, rate };
    }), { text: first, rate: 0.85 });
    await page.evaluate(() => window.spoken[0].onend());
    await page.waitForFunction(() => window.spoken.length === 2);
    assert.equal(await page.evaluate(() => window.spoken[1].text), second);

    await page.getByRole('button', { name: '멈춤' }).click();
    await page.getByRole('button', { name: '이어서 듣기' }).click();
    await page.waitForFunction(() => window.spoken.length === 3);
    assert.equal(await page.evaluate(() => window.spoken[2].text), first);

    await page.goto(base + '#/passive');
    assert.equal(await selection.inputValue(), lesson.id);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
    console.log('PASS: passive list and lesson retry, keyboard repeat mode, level speed, phrase pause/resume, and last lesson');
  } finally { await browser.close(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
