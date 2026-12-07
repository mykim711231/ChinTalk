import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { loadLesson, loadMeta } from '../lib/contentLoader';
import { speak } from '../lib/tts';
import ChunkCard from '../components/ChunkCard';
import HanText from '../components/HanText';
import GrammarText from '../components/GrammarText';
import { alignChars } from '../lib/pinyin';
import { useSettingsStore } from '../stores/useSettingsStore';
import { useWordSheet } from '../stores/useWordSheet';
import { getMasteryResult, useProgressStore } from '../stores/useProgressStore';
import Icon from '../components/Icon';
import type { Lesson, LessonMeta, Verse, Vocab } from '../types/lesson';
import { usePlaybackFollow } from '../hooks/usePlaybackFollow';
import { isBasicMode } from '../lib/compatibility';
import { useLessonPlayback } from '../hooks/useLessonPlayback';
import { grammarItems } from '../lib/readAloud';
import { DIALOG_PASSES, LISTENING_GUIDE, LISTENING_PASSES, VOCAB_GUIDE, VOCAB_PASSES } from '../lib/learningListening';

const TABS = [
  ['text', '기본 대화'],
  ['dialog', '응용 대화'],
  ['vocab', '주요 단어'],
  ['memory', '묶음 단어'],
] as const;
type LessonTab = typeof TABS[number][0];
type Tab = LessonTab | 'grammar';
type Word = Pick<Vocab, 'zh' | 'pinyin' | 'ko'> & Partial<Vocab>;

export default function LessonPage() {
  const basic = isBasicMode();
  const { id = '' } = useParams();
  const [lesson, setLesson] = useState<Lesson | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>('text');
  const settings = useSettingsStore();
  const { toggle } = settings;
  const progress = useProgressStore();
  const { setLast } = progress;
  const [meta, setMeta] = useState<LessonMeta[]>([]);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const nav = useNavigate();
  const readItems = tab === 'grammar' ? grammarItems(lesson) : [];
  const readOnly = tab === 'grammar'; // 가림 단계가 없는 탭: 전체 듣기만 제공
  const tabLabel = readOnly ? '문법' : TABS.find(([value]) => value === tab)?.[1];
  const isVocabulary = tab === 'vocab' || tab === 'memory';
  const playableVerses = tab === 'text' ? lesson?.text ?? []
    : tab === 'dialog' ? lesson?.dialogs.flatMap((d) => d.turns.map((t) => t.verse)) ?? []
    : isVocabulary ? (tab === 'vocab' ? lesson?.vocab ?? [] : lesson?.related.flatMap((group) => group.rows) ?? [])
      .map((w): Verse => ({ zh: w.zh, pinyin: w.pinyin, ko: w.ko, chunks: [] }))
    : readItems.map((r) => r.verse);
  const playableSpeakers = tab === 'dialog' ? lesson?.dialogs.flatMap((d) => d.turns.map((t) => t.speaker)) : undefined;
  const passList = isVocabulary ? VOCAB_PASSES : tab === 'dialog' ? DIALOG_PASSES : LISTENING_PASSES;
  const passCount = passList.length;
  const playback = useLessonPlayback(playableVerses, `${id}:${tab}`, passList, playableSpeakers);
  const { playing, pass, display, stop: stopAll } = playback;
  const { showZh, showKo } = display ?? settings;
  const readingSetting = isVocabulary ? 'showWordPinyin' : 'showPinyin';
  const showPinyin = display?.showPinyin ?? settings[readingSetting];
  const learning = pass !== null;
  const ordinary = playing >= 0 && !learning;
  const follow = usePlaybackFollow(playing, `${lesson?.id ?? ''}:${tab}:${pass ?? ''}`);

  useEffect(() => { void loadMeta().then(setMeta); }, []);
  useEffect(() => useWordSheet.subscribe(({ target }, previous) => {
    if (target && target !== previous.target) stopAll();
  }), [stopAll]);

  const selectTab = (nextTab: Tab) => {
    if (nextTab === tab) return;
    stopAll();
    setTab(nextTab);
  };
  const moveTab = (event: KeyboardEvent<HTMLButtonElement>, key: LessonTab) => {
    const index = TABS.findIndex(([value]) => value === key);
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? TABS.length - 1
      : event.key === 'ArrowLeft' ? (index + TABS.length - 1) % TABS.length
      : event.key === 'ArrowRight' ? (index + 1) % TABS.length : -1;
    if (target < 0) return;
    event.preventDefault();
    const [nextTab] = TABS[target];
    selectTab(nextTab);
    document.getElementById('lesson-tab-' + nextTab)?.focus();
  };
  const idx = meta.findIndex((m) => m.id === id);
  const prev = idx > 0 ? meta[idx - 1] : undefined;
  const next = idx >= 0 ? meta[idx + 1] : undefined;
  const onTouchEnd = (e: React.TouchEvent) => {
    const t = touch.current; touch.current = null;
    if (!t) return;
    const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y;
    if (Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 2) {
      const to = dx < 0 ? next : prev;
      if (to) nav(`/lesson/${to.id}`);
    }
  };

  useEffect(() => {
    let active = true;
    setLesson(undefined);
    loadLesson(id).then((l) => {
      if (!active) return;
      setLesson(l ?? null);
      if (l) setLast(l.id);
    });
    return () => { active = false; };
  }, [id, setLast]);

  if (lesson === undefined) return <main className="p-4">불러오는 중…</main>;
  if (lesson === null)
    return (
      <main className="p-4">
        과를 찾을 수 없습니다.{' '}
        <Link to="/path" className="text-brand">
          목록으로
        </Link>
      </main>
    );

  const chip = (on: boolean) =>
    `px-3 py-1 rounded-full text-sm border disabled:opacity-40 disabled:cursor-not-allowed ${on ? 'bg-brand text-white border-brand' : 'border-slate-300 text-slate-600'}`;
  const canDisplay = tab === 'text' || tab === 'dialog';
  const masterySource = 'all';
  const masteryResult = getMasteryResult(progress, lesson.id, masterySource);
  const readingMode = !settings.fadePinyin || lesson.level <= 2 ? 'show' : lesson.level === 3 ? 'tap' : 'hide';
  const showWordDetails = learning ? showZh && showPinyin && showKo : showZh || showPinyin || showKo;
  const renderWords = (words: Word[], offset = 0) => (
    <ul className="space-y-2">
      {words.map((word, index) => {
        const line = offset + index;
        return (
          <li key={line} data-playback-line={line} aria-current={line === playing ? 'true' : undefined}
            className={`card !p-3 ${line === playing ? 'ring-2 ring-brand' : ''}`}>
            <div className="flex items-start gap-2">
              <button type="button" aria-label={showZh ? word.zh + ' 듣기' : '단어 듣기'} onClick={() => { stopAll(); void speak(word.zh); }}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand text-white">
                <Icon name="speaker" size={16} />
              </button>
              <div className="min-w-0">
                <p className="flex flex-wrap items-baseline gap-2">
                  {showZh && <HanText zh={word.zh} pinyin={word.pinyin} ruby={showPinyin} className="reading-zh" />}
                  {showPinyin && (!showZh || !alignChars(word.zh, word.pinyin)) && <span lang="zh-Latn-pinyin" className="reading-pinyin text-sm">{word.pinyin}</span>}
                  {showKo && word.pos && <span className="text-xs text-slate-500">{word.pos}</span>}
                </p>
                {showKo && <p className="text-sm text-slate-700">{word.ko}</p>}
                {showWordDetails && showKo && word.hanjaNote && <p className="mt-1 text-xs text-slate-500">{word.hanjaNote}</p>}
                {showWordDetails && word.exZh && (
                  <div className="mt-2 rounded-xl bg-brand-50 p-2">
                    {showZh && <HanText zh={word.exZh} pinyin={word.exPinyin ?? ''} ruby={showPinyin} interactive={false} />}
                    {showPinyin && word.exPinyin && (!showZh || !alignChars(word.exZh, word.exPinyin)) && (
                      <p lang="zh-Latn-pinyin" className="reading-pinyin text-sm">{word.exPinyin}</p>
                    )}
                    {showKo && word.exKo && <p className="text-xs text-slate-600">{word.exKo}</p>}
                    <button type="button" onClick={() => { stopAll(); void speak(word.exZh!); }}
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
                      <Icon name="speaker" size={13} /> 예문 듣기
                    </button>
                  </div>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <main ref={follow.readingRef} className="space-y-4 p-4 pb-28" onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }} onTouchEnd={onTouchEnd}>
      <Link to="/path" className="inline-flex items-center gap-1 text-sm text-slate-500">
        <Icon name="chevronLeft" size={16} /> 목차
      </Link>
      <header>
        <p className="text-xs font-semibold text-brand">{lesson.vol}권 {lesson.no}과 · Lv.{lesson.level}</p>
        <h1 className="text-xl font-bold">{lesson.titleKo}</h1>
        <p className="text-sm text-slate-600">
          <span lang="zh-Hans" className="font-hanzi">{lesson.titleZh}</span>
          {lesson.titlePinyin && <span lang="zh-Latn-pinyin" className="ml-2 reading-pinyin">{lesson.titlePinyin}</span>}
        </p>
      </header>
      <div ref={follow.controlsRef} role="group" className="playback-controls flex flex-wrap items-center gap-2" aria-label="듣기 설정">
        {!basic && <button type="button" disabled={!lesson.text.length && !lesson.dialogs.some(({ turns }) => turns.length > 0)} onClick={() => nav(`/daily?id=${lesson.id}`)} className="inline-flex items-center gap-1.5 rounded-full bg-brand text-white text-sm font-semibold px-3 py-1 disabled:opacity-40 disabled:cursor-not-allowed">
          <Icon name="timer" size={14} /> 10분 데일리
        </button>}
        {!basic && <button type="button" disabled={!canDisplay || !playableVerses.length} onClick={() => nav(`/lesson/${lesson.id}/mastery?source=${masterySource}`)} title={!canDisplay ? '기본·응용 대화 탭에서 사용할 수 있어요.' : undefined} className="inline-flex items-center gap-1.5 rounded-full bg-brand text-white text-sm font-semibold px-3 py-1 disabled:opacity-40 disabled:cursor-not-allowed">
          <Icon name="target" size={14} /> 심화 학습{masteryResult ? ' (완료)' : ''}
        </button>}
        {!readOnly && <button type="button" disabled={!playableVerses.length} aria-pressed={learning} aria-describedby="learning-listening-guide" onClick={() => { if (learning) stopAll(); else void playback.play('learning'); }} className="inline-flex items-center gap-1.5 rounded-full border border-brand text-brand text-sm font-semibold px-3 py-1 disabled:opacity-40 disabled:cursor-not-allowed">
          <Icon name={learning ? 'stop' : 'repeat'} size={14} /> {learning ? '학습 듣기 멈추기' : `${tabLabel} ${passCount}회 학습 듣기`}
        </button>}
        <button type="button" disabled={!playableVerses.length} aria-pressed={ordinary}
          onClick={() => { if (ordinary) stopAll(); else void playback.play('once', { withKo: !readOnly && settings.lessonKoVoice }); }}
          className="inline-flex items-center gap-1.5 rounded-full border border-brand text-brand text-sm font-semibold px-3 py-1 disabled:opacity-40 disabled:cursor-not-allowed">
          <Icon name={ordinary ? 'stop' : 'play'} size={14} /> {ordinary ? '멈추기' : `${tabLabel} 전체 듣기`}
        </button>
        {playing >= 0 && <span role="status" className="basis-full rounded-lg border border-brand bg-white px-3 py-1.5 text-xs text-brand">{learning ? `${pass + 1}/${passCount}회 · ${playback.passLabel} · ` : '재생 중 '}{(learning ? playback.step : playing) + 1}/{playableVerses.length}{isVocabulary ? '단어' : '문장'}</span>}
      </div>
      {playback.completed && <p role="status" className="text-sm text-brand mb-2">{passCount}회 학습 듣기를 마쳤어요. 기존 표시 설정으로 돌아왔어요.</p>}
      {readOnly
        ? <p className="text-xs text-slate-500 mb-3">예문 옆 스피커를 누르면 중국어를 들어요. 문법 전체 듣기도 중국어 예문만 차례로 읽어요.</p>
        : <p id="learning-listening-guide" className="text-xs text-slate-500 mb-3">{isVocabulary ? VOCAB_GUIDE : LISTENING_GUIDE} 매회 {isVocabulary ? '단어' : '선택한 내용'} 전체를 듣고, 종료하면 기존 표시 설정으로 돌아와요.</p>}
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist" aria-label="교재 내용">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" id={'lesson-tab-' + key}
            aria-controls={'lesson-panel-' + key} aria-selected={tab === key} tabIndex={tab === key || (readOnly && key === 'text') ? 0 : -1}
            onKeyDown={(event) => moveTab(event, key)} onClick={() => selectTab(key)}
            className={`min-h-11 flex-1 whitespace-nowrap border-b-2 px-1 py-2 text-xs font-semibold sm:px-2 sm:text-sm ${tab === key ? 'border-brand text-brand' : 'border-transparent text-slate-600'}`}>
            {label}
          </button>
        ))}
      </div>
      {TABS.filter(([key]) => key !== tab).map(([key]) => (
        <div key={key} role="tabpanel" id={'lesson-panel-' + key} aria-labelledby={'lesson-tab-' + key} hidden />
      ))}
      <div role="group" className="flex flex-wrap items-center gap-2" aria-label="표시와 보충 학습">
        <button type="button" disabled={learning} aria-pressed={showZh} className={chip(showZh)} onClick={() => toggle('showZh')}>한자</button>
        <button type="button" disabled={learning} aria-pressed={showPinyin} className={chip(showPinyin)} onClick={() => toggle(readingSetting)}>병음</button>
        <button type="button" disabled={learning} aria-pressed={showKo} className={chip(showKo)} onClick={() => toggle('showKo')}>한글</button>
        {lesson.grammar.length > 0 && (
          <button type="button" id="lesson-grammar-button" aria-controls="lesson-panel-grammar" aria-current={readOnly ? 'true' : undefined} className={`ml-auto ${chip(readOnly)}`}
            onClick={() => selectTab('grammar')}>문법</button>
        )}
      </div>
      {!!lesson.grammar.length && !readOnly && <div id="lesson-panel-grammar" hidden />}
      {!learning && showZh && !readOnly && <p className="text-xs text-slate-600">한자를 누르면 단어의 뜻과 발음을 볼 수 있어요.</p>}
      <div id={'lesson-panel-' + tab} role={readOnly ? 'region' : 'tabpanel'} aria-labelledby={readOnly ? 'lesson-grammar-button' : 'lesson-tab-' + tab} className="space-y-3">
      {tab === 'text' && lesson.text.map((v, i) => (
        <div key={i} data-playback-line={i} aria-current={i === playing ? 'true' : undefined} className={i === playing ? 'ring-2 ring-brand rounded-xl' : ''}><ChunkCard verse={v} onBeforeSpeak={stopAll} display={display} readingMode={readingMode} /></div>
      ))}

      {tab === 'vocab' && renderWords(lesson.vocab)}

      {tab === 'memory' && (
        <>
          {lesson.related.length === 0 && <p role="status" className="text-sm text-slate-600">이 과에는 묶음 단어가 없어요.</p>}
          {lesson.related.map((group, index) => (
            <section key={index} className="space-y-2">
              <h2 className="text-sm font-semibold text-brand">{group.title} ({group.rows.length})</h2>
              {renderWords(group.rows, lesson.related.slice(0, index).reduce((count, previous) => count + previous.rows.length, 0))}
            </section>
          ))}
        </>
      )}

      {tab === 'grammar' &&
        lesson.grammar.map((g, i) => (
          <article key={i} className="grammar-card border border-slate-200 rounded-xl p-3 sm:p-4 mb-3">
            <h3 className="font-semibold leading-relaxed mb-3"><GrammarText text={g.title} readings={g.readings?.title} showPinyin={showPinyin} /></h3>
            {g.lines.map((l, j) => {
              const k = readItems.findIndex((r) => r.group === i && r.line === j);
              const example = k >= 0 ? readItems[k].verse : null;
              const koStart = example?.ko ? l.lastIndexOf(example.ko) : -1;
              const note = l.match(/^(핵심|문형|주의):\s*(.*)$/);
              return (
                <div key={j} data-grammar-note={note?.[1]} data-playback-line={k >= 0 ? k : undefined} aria-current={k >= 0 && k === playing ? 'true' : undefined} className={`text-sm sm:text-base leading-relaxed text-slate-700 mb-2 break-words ${j === 3 ? 'border-t border-slate-200 pt-3 mt-3' : ''} ${k >= 0 && k === playing ? 'ring-2 ring-brand rounded' : ''}`}>
                  {note ? <GrammarText text={l} readings={g.readings?.lines[j]} showPinyin={showPinyin} /> : example ? (
                    <div className="grammar-example grid grid-cols-[2.75rem_minmax(0,1fr)] gap-2 items-start">
                      <button type="button" data-grammar-audio aria-label={`${example.zh} 듣기`} onClick={() => { stopAll(); void speak(example.zh); }} className="w-11 h-11 rounded-full bg-brand text-white flex items-center justify-center">
                        <Icon name="speaker" size={18} />
                      </button>
                      <div className="min-w-0">
                        {showPinyin && (!showZh || !alignChars(example.zh, example.pinyin)) && <div lang="zh-Latn-pinyin" className="reading-pinyin mb-1">{example.pinyin}</div>}
                        {showZh && <div className="reading-zh"><HanText zh={example.zh} pinyin={example.pinyin} ruby={showPinyin} interactive={false} /></div>}
                        {showKo && example.ko && <div lang="ko" className="mt-1"><GrammarText text={example.ko} readings={g.readings?.lines[j].filter(r => r.start >= koStart).map(r => ({ ...r, start: r.start - koStart }))} showPinyin={showPinyin} /></div>}
                      </div>
                    </div>
                  ) : <GrammarText text={l} readings={g.readings?.lines[j]} showPinyin={showPinyin} />}
                </div>
              );
            })}
          </article>
        ))}

      {tab === 'dialog' &&
        lesson.dialogs.map((d, i) => (
          <div key={i}>
            <h3 className="font-semibold text-sm mb-1">{d.title}</h3>
            {d.turns.map((t, j) => (
              <div key={j} data-playback-line={lesson.dialogs.slice(0, i).reduce((n, section) => n + section.turns.length, 0) + j} aria-current={lesson.dialogs.slice(0, i).reduce((n, section) => n + section.turns.length, 0) + j === playing ? 'true' : undefined} className={lesson.dialogs.slice(0, i).reduce((n, section) => n + section.turns.length, 0) + j === playing ? 'ring-2 ring-brand rounded-xl' : ''}>
                <ChunkCard verse={t.verse} speaker={t.speaker} onBeforeSpeak={stopAll} display={display} readingMode={readingMode} />
              </div>
            ))}
          </div>
        ))}

      </div>

      <nav aria-label="교재 이동" className="flex items-center justify-between gap-2 border-t border-slate-200 pt-4">
        {prev ? <Link to={`/lesson/${prev.id}`} className="inline-flex min-h-11 items-center gap-1 rounded-full border border-slate-200 px-3 text-sm"><Icon name="chevronLeft" size={14} /> 이전 과</Link> : <span />}
        <Link to="/path" className="text-sm text-slate-600 underline">교재 목차</Link>
        {next ? <Link to={`/lesson/${next.id}`} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-brand px-3 text-sm font-semibold text-white">다음 과 <Icon name="chevronRight" size={14} /></Link> : <span />}
      </nav>
    </main>
  );
}
