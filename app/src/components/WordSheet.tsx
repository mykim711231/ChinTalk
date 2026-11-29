import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { lookup, readingLang, senseViews, type Hit } from '../lib/dict';
import { speakAsync, stopSpeak } from '../lib/tts';
import { useWordSheet } from '../stores/useWordSheet';
import Icon from './Icon';

/** 단어 발음 버튼 — 40px 원형 아이콘 */
function AudioButton({ text, className = '' }: { text: string; className?: string }) {
  const [playing, setPlaying] = useState(false);
  const request = useRef(0);

  useEffect(() => () => { request.current += 1; }, []);

  const toggle = () => {
    if (playing) {
      request.current += 1;
      setPlaying(false);
      stopSpeak();
      return;
    }
    const current = ++request.current;
    setPlaying(true);
    void speakAsync(text).catch(() => {}).finally(() => {
      if (request.current === current) setPlaying(false);
    });
  };

  const action = playing ? '멈추기' : '듣기';
  const aria = `단어 발음 ${action}`;
  const base = 'flex-none bg-brand text-white transition hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

  return (
    <button type="button" aria-label={aria} title={aria} aria-pressed={playing} onClick={toggle}
      className={`grid h-10 w-10 place-items-center rounded-full ${base} ${className}`}>
      <Icon name={playing ? 'stop' : 'speaker'} size={20} />
    </button>
  );
}

/** 글자 탭 → 단어장 바텀시트 */
export default function WordSheet() {
  const { target, close } = useWordSheet();
  const [hits, setHits] = useState<Hit[] | null>(null);

  useEffect(() => {
    setHits(null);
    if (!target) return;
    let off = false;
    void lookup(target.zh, target.idx).then((h) => { if (!off) setHits(h); });
    return () => { off = true; };
  }, [target]);
  useEffect(() => {
    if (!target) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [target, close]);

  if (!target) return null;
  const ch = [...target.zh][target.idx];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={close}>
      <div role="dialog" aria-modal="true" aria-label="단어장" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[75vh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-xl space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-brand">단어장</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <AudioButton text={ch} />
              <b lang="zh-Hans" className="font-hanzi break-words text-2xl font-semibold text-slate-900">{ch}</b>
              {target.py && <span lang="zh-Latn-pinyin" className="text-sm text-slate-600">{target.py}</span>}
            </div>
          </div>
          <button type="button" aria-label="닫기" onClick={close} className="shrink-0 rounded-full border border-slate-200 px-4 py-2 text-sm font-medium">닫기</button>
        </div>
        {hits === null && <p className="text-sm text-slate-500">찾는 중…</p>}
        {hits?.length === 0 && <p className="text-sm text-slate-500">이 글자가 들어간 단어가 단어장에 아직 없어요.</p>}
        {hits?.map(({ word, entry }) => {
          const senses = senseViews(entry);
          const primary = senses[0];
          const others = senses.slice(1);
          const related = (entry.related ?? []).filter((r) => r.zh);
          return (
          <div key={word} className="rounded-xl border border-slate-200 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <AudioButton text={word} />
              <b lang="zh-Hans" className="font-hanzi text-2xl font-semibold text-slate-900">{word}</b>
              {entry.p && <span lang={readingLang(entry)} className="text-sm text-slate-600">{entry.p}</span>}
            </div>
            {primary && <p className="mt-2 text-base font-medium text-slate-900">{primary.korean}</p>}
            {entry.h?.trim() && <p className="mt-1 text-xs text-slate-600">어원 · {entry.h}</p>}
            {others.length > 0 && (
              <details className="mt-2 rounded-xl border border-slate-200 p-3">
                <summary className="cursor-pointer select-none text-sm font-semibold text-brand">다른 뜻 {others.length}개</summary>
                <ol start={2} className="mt-2 list-inside list-decimal space-y-0.5 text-sm text-slate-700">
                  {others.map((sense, i) => <li key={`${sense.korean}-${i}`}>{sense.korean}</li>)}
                </ol>
              </details>
            )}
            <div className="mt-2 space-y-1">
              <h3 className="text-sm font-semibold text-brand">출처</h3>
              {entry.l ? (
                <Link to={`/lesson/${entry.l}`} onClick={close} className="inline-block text-xs text-brand underline">{entry.l} 과에서 보기</Link>
              ) : (
                <span className="text-xs text-slate-600">공통 사전</span>
              )}
            </div>
            {related.length > 0 && (
              <div className="mt-2 space-y-1">
                <h3 className="text-sm font-semibold text-brand">관련 어휘</h3>
                <ul className="space-y-0.5 text-sm text-slate-700">
                  {related.map((r, i) => (
                    <li key={`${r.zh}-${r.pinyin}-${i}`}>
                      <span lang="zh-Hans" className="font-hanzi text-base font-medium text-slate-900">{r.zh}</span>
                      {r.pinyin && <span lang="zh-Latn-pinyin" className="ml-1 text-xs text-slate-500">{r.pinyin}</span>}
                      {r.ko && <span className="ml-1 text-xs text-slate-600">· {r.ko}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          );
        })}
      </div>
    </div>
  );
}
