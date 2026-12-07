import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { lookup, readingLang, senseViews, type Hit } from '../lib/dict';
import { speakAsync, stopSpeak } from '../lib/tts';
import { useWordSheet } from '../stores/useWordSheet';
import { useSettingsStore } from '../stores/useSettingsStore';
import Icon from './Icon';

/** 글자 탭 → 단어장 바텀시트 */
export default function WordSheet() {
  const { target, close } = useWordSheet();
  const showWordPinyin = useSettingsStore((state) => state.showWordPinyin);
  const [hits, setHits] = useState<Hit[] | null>(null);
  const nativeDialog = typeof window.HTMLDialogElement?.prototype.showModal === 'function';
  const dialog = useRef<HTMLDialogElement>(null);
  const fallback = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const isOpen = target !== null;
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<{ word: string } | null>(null);

  const closeSheet = () => {
    if (audio.current) {
      audio.current = null;
      stopSpeak();
    }
    setPlaying(null);
    close();
  };
  const playWord = (word: string) => {
    if (audio.current?.word === word) {
      audio.current = null;
      setPlaying(null);
      stopSpeak();
      return;
    }
    const request = { word };
    audio.current = request;
    setPlaying(word);
    void speakAsync(word).catch(() => {}).finally(() => {
      if (audio.current !== request) return;
      audio.current = null;
      setPlaying(null);
    });
  };

  useEffect(() => () => {
    if (!audio.current) return;
    audio.current = null;
    stopSpeak();
  }, []);

  useEffect(() => {
    setHits(null);
    if (!target) return;
    let off = false;
    void lookup(target.zh, target.idx).then((h) => { if (!off) setHits(h); });
    return () => { off = true; };
  }, [target]);
  useLayoutEffect(() => {
    if (!isOpen) return;
    const element = dialog.current;
    const root = element ? null : document.getElementById('root');
    const wasHidden = root?.getAttribute('aria-hidden');
    const wasInert = root?.hasAttribute('inert');
    const previousOverflow = document.body.style.overflow;
    const trigger = document.activeElement;
    element?.showModal();
    closeButton.current?.focus({ preventScroll: true });
    root?.setAttribute('inert', '');
    root?.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = 'hidden';
    return () => {
      element?.close();
      if (!wasInert) root?.removeAttribute('inert');
      if (wasHidden == null) root?.removeAttribute('aria-hidden');
      else root?.setAttribute('aria-hidden', wasHidden);
      document.body.style.overflow = previousOverflow;
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || nativeDialog || !fallback.current) return;
    const panel = fallback.current;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeButton.current?.click();
      } else if (event.key === 'Tab') {
        const controls = [...panel.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], summary')].filter((control) => control.getClientRects().length);
        const boundary = event.shiftKey ? controls[0] : controls[controls.length - 1];
        const destination = event.shiftKey ? controls[controls.length - 1] : controls[0];
        if (!panel.contains(document.activeElement) || document.activeElement === boundary) {
          event.preventDefault();
          destination?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, nativeDialog]);

  if (!target) return null;
  const ch = [...target.zh][target.idx];
  const audioButton = (word: string) => {
    const active = playing === word;
    return (
      <button type="button" onClick={() => playWord(word)} aria-pressed={active} aria-label={`단어 발음 ${active ? '멈추기' : '듣기'}`}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-white focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2">
        <Icon name={active ? 'stop' : 'speaker'} size={20} />
      </button>
    );
  };
  const content = (
      <section className="absolute inset-x-0 bottom-0 mx-auto max-h-[80vh] max-w-xl space-y-3 overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl supports-[height:100dvh]:max-h-[80dvh]">
        <div className="flex items-center justify-between gap-3">
          <h2 id="word-sheet-title" className="text-sm font-semibold text-brand">단어장</h2>
          <button ref={closeButton} type="button" onClick={closeSheet} aria-label="닫기" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-slate-200 text-xl leading-none text-slate-500">×</button>
        </div>
        {!hits?.length && <div className="flex flex-wrap items-center gap-2">
          {ch && audioButton(ch)}
          <b lang="zh-Hans" className="font-hanzi break-words text-2xl font-semibold text-slate-900">{ch}</b>
          {showWordPinyin && target.py && <span lang="zh-Latn-pinyin" className="text-sm text-slate-600">{target.py}</span>}
        </div>}
        {hits === null && <p role="status" className="text-sm text-slate-500">찾는 중…</p>}
        {hits?.length === 0 && <p className="text-sm text-slate-500">이 글자가 들어간 단어가 단어장에 아직 없어요.</p>}
        {hits?.map(({ word, entry }, index) => {
          const senses = senseViews(entry);
          const primary = senses[0];
          const others = senses.slice(1);
          const related = (entry.related ?? []).filter((r) => r.zh);
          return (
          <div key={word} className={index === 0 ? undefined : 'rounded-xl border border-slate-200 p-3'}>
            <div className="flex flex-wrap items-center gap-2">
              {audioButton(word)}
              <b lang="zh-Hans" className="font-hanzi text-2xl font-semibold text-slate-900">{word}</b>
              {showWordPinyin && entry.p && <span lang={readingLang(entry)} className="text-sm text-slate-600">{entry.p}</span>}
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
                <Link to={`/lesson/${entry.l}`} onClick={closeSheet} className="inline-block text-xs text-brand underline">{entry.l} 과에서 보기</Link>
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
                      {showWordPinyin && r.pinyin && <span lang="zh-Latn-pinyin" className="ml-1 text-xs text-slate-500">{r.pinyin}</span>}
                      {r.ko && <span className="ml-1 text-xs text-slate-600">· {r.ko}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          );
        })}
      </section>
  );

  return createPortal(nativeDialog ? (
    <dialog ref={dialog} aria-labelledby="word-sheet-title" className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-slate-950/50"
      onCancel={(event) => { event.preventDefault(); closeSheet(); }} onClick={(event) => { if (event.target === event.currentTarget) closeSheet(); }}>
      {content}
    </dialog>
  ) : (
    <div ref={fallback} role="dialog" aria-modal="true" aria-labelledby="word-sheet-title" className="fixed inset-0 z-50 bg-slate-950/50"
      onClick={(event) => { if (event.target === event.currentTarget) closeSheet(); }}>
      {content}
    </div>
  ), document.body
  );
}
