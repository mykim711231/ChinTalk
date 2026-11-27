import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Lesson } from '../src/types/lesson';
import { grammarItems, splitGrammarLine } from '../src/lib/readAloud';

const root = fileURLToPath(new URL('../../', import.meta.url));
const lessons: Lesson[] = Array.from({ length: 8 }, (_, i) =>
  JSON.parse(readFileSync(join(root, `app/public/data/lessons-vol${i + 1}.json`), 'utf8')) as Lesson[]).flat();

test('all 160 lessons publish their source teaching notes and retain examples', () => {
  assert.equal(lessons.length, 160);
  let cards = 0;
  for (const lesson of lessons) {
    const dir = join(root, `Doc/Markdown/vol${lesson.vol}`);
    const prefix = `vol${lesson.vol}_${String(lesson.no).padStart(2, '0')}_`;
    const name = readdirSync(dir).find(name => name.startsWith(prefix) && name.endsWith('.md'));
    assert.ok(name, lesson.id);
    const source = readFileSync(join(dir, name), 'utf8').replace(/\r\n/g, '\n');
    const section = source.split(/^## 语法点[^\n]*\n/m)[1]?.split(/^## /m)[0];
    assert.ok(section, `${lesson.id}: grammar source`);
    const blocks = section.split(/^### /m).slice(1);
    assert.equal(lesson.grammar.length, blocks.length, lesson.id);
    lesson.grammar.forEach((card, index) => {
      const key = `${lesson.id}/${index + 1}`;
      for (const [line, label] of ['핵심', '문형', '주의'].entries()) {
        assert.ok(card.lines[line]?.startsWith(`${label}: `), `${key}: ${label}`);
        assert.ok(card.lines[line].slice(label.length + 2).trim(), `${key}: nonempty ${label}`);
        assert.equal(splitGrammarLine(card.lines[line]), null, `${key}: notes are not spoken examples`);
      }
      assert.ok(card.lines.length > 3, `${key}: existing examples or supplementary lines`);
      const sourceLines = blocks[index].split('\n').slice(1).filter(line => line.trim() !== '---')
        .map(line => line.replace(/^-\s*/, '').trim()).filter(Boolean);
      assert.deepEqual(card.lines, sourceLines, `${key}: generated data matches Markdown`);
      cards++;
    });
    for (const item of grammarItems(lesson)) {
      assert.ok(item.line >= 3, `${lesson.id}: listening skips teaching notes`);
      assert.ok(/[一-鿿]/.test(item.verse.zh), `${lesson.id}: Chinese example`);
      assert.ok(!/[가-힣]/.test(item.verse.zh), `${lesson.id}: no Korean in Chinese utterance`);
    }
  }
  assert.equal(cards, 648);
});

test('Chinese terms embedded in a Korean explanation never become audio examples', () => {
  for (const line of [
    '핵심: 会는 능력과 미래 예측을 나타내므로 문맥을 구별해요.',
    '문형: 주어 + 把 + 대상 + 동사 + 결과/장소.',
    '주의: 只要…就…와 只有…才…는 조건의 논리가 달라요.',
  ]) assert.equal(splitGrammarLine(line), null);
  assert.deepEqual(splitGrammarLine('你好。 Nǐ hǎo. 안녕하세요.'), { zh: '你好。', ko: '안녕하세요.' });
});
