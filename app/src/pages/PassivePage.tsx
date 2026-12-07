import { useCallback, useEffect, useRef, useState } from 'react';
import { onPlaybackExit, playbackDelay } from '../lib/playbackLifecycle';
import { Link, useSearchParams } from 'react-router-dom';
import { loadLesson } from '../lib/contentLoader';
import { playPassive, stopPassive } from '../lib/tts';
import { useSettingsStore } from '../stores/useSettingsStore';
import { useOfflineStore } from '../stores/useOfflineStore';
import Icon from '../components/Icon';
import ScreenLock from '../components/ScreenLock';
import LessonRange from '../components/LessonRange';
import { useLessonRange } from '../hooks/useLessonRange';
import { studyLines, studySourceLabel } from '../lib/studyContent';
import { useStudySource } from '../hooks/useStudySource';
import { isBasicMode } from '../lib/compatibility';

type Mode = 'one' | 'all' | 'shuffle';
const MODES: { v: Mode; l: string; icon: string }[] = [
  { v: 'one', l: '한 과 반복', icon: 'repeat' },
  { v: 'all', l: '순차', icon: 'arrowRight' },
  { v: 'shuffle', l: '랜덤', icon: 'shuffle' },
];
const btnBrand = 'inline-flex items-center gap-1.5 rounded-full bg-brand text-white text-sm font-semibold px-4 py-2 disabled:opacity-40';

/** 선택한 범위의 본문·회화를 선택한 음성 방식으로 반복 재생한다. */
export default function PassivePage() {
  const basic = isBasicMode();
  const { source } = useStudySource();
  const [params] = useSearchParams();
  const requestedId = params.get('id');
  const range = useLessonRange(requestedId, 'all');
  const rate = useSettingsStore((s) => s.ttsRate);
  const [mode, setMode] = useState<Mode>('all');
  const [cur, setCur] = useState<string | null>(requestedId);
  const currentId = cur && range.selected.has(cur) ? cur : range.scope[0]?.id ?? '';
  const [playing, setPlaying] = useState(false);
  const passiveLock = useSettingsStore((s) => s.passiveLock);
  const setPassiveLock = useSettingsStore((s) => s.setPassiveLock);
  const [unlocked, setUnlocked] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const session = useRef<AbortController | null>(null);
  const checkpoint = useRef<{ id: string; selection: string; index: number } | null>(null);
  const [paused, setPaused] = useState(false);
  const listRef = useRef(range.scope);
  listRef.current = range.scope;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const stop = useCallback(() => {
    session.current?.abort(); session.current = null;
    stopPassive();
    setPlaying(false);
    if (!basic && 'mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
  }, [basic]);

  useEffect(() => {
    stop();
    checkpoint.current = null;
    setPaused(false);
    setNote(null);
    setCur(requestedId);
  }, [requestedId, stop]);

  const resetPlayback = () => {
    stop();
    checkpoint.current = null;
    setPaused(false);
    setNote(null);
  };

  const changeRange = (next: ReadonlySet<string>) => {
    resetPlayback();
    range.setSelected(next);
  };

  useEffect(() => onPlaybackExit(() => {
    if (!session.current) return;
    stop();
    setPaused(true);
  }), [stop]);

  const playFrom = useCallback(async (startId: string, resume = false) => {
    if (document.hidden || !listRef.current.some(({ id }) => id === startId)) return;
    session.current?.abort();
    const controller = new AbortController();
    session.current = controller;
    const { signal } = controller;
    stopPassive();
    setPaused(false);
    setUnlocked(false);
    if (!resume) checkpoint.current = null;
    let id: string | null = startId;
    setPlaying(true);
    setNote(null);
    let emptyLessons = 0;
    while (id && !signal.aborted) {
      const m = listRef.current.find((x) => x.id === id);
      const lesson = await loadLesson(id);
      if (!lesson || !m || signal.aborted) break;
      setCur(id);
      if (!basic && 'mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({ title: `${lesson.no}. ${lesson.titleZh} · ${studySourceLabel(source)}`, artist: 'ChinTalk', album: `Vol.${lesson.vol}` });
        navigator.mediaSession.playbackState = 'playing';
      }
      const lines = studyLines(lesson, source);
      const position = checkpoint.current;
      const offset = position?.id === id && position.selection === source ? position.index : 0;
      let played = offset;
      for (let index = offset; index < lines.length; index++) {
        const { verse: v } = lines[index];
        checkpoint.current = { id, selection: source, index };
        if (signal.aborted) return;
        const { koVoice, koRate } = useSettingsStore.getState();
        const koText = koVoice ? v.ko : '';
        if (koText) { // 편하게 듣기는 한국어 → 원문 순서로 고정
          await playbackDelay(300, signal);
          if (signal.aborted) return;
          await playPassive(koText, koRate, 'ko');
          if (signal.aborted) return;
        }
        if (await playPassive(v.zh, rate, 'zh', lines[index].speaker)) played++;
        if (signal.aborted) return;
        if (useOfflineStore.getState().playbackError) { stop(); return; }
        await playbackDelay(700, signal);
      }
      if (signal.aborted) return;
      if (!played) setNote('이 과에서 선택한 대상을 재생하지 못했어요. 다른 과나 대상을 선택해 주세요.');
      emptyLessons = played ? 0 : emptyLessons + 1;
      const list = listRef.current;
      checkpoint.current = null;
      const mo = modeRef.current;
      if (mo === 'one') { if (!played) id = null; }
      else if (!list.length) id = null;
      else if (mo === 'shuffle' && list.length > 1) {
        const other = list.filter((lesson) => lesson.id !== id);
        id = other[Math.floor(Math.random() * other.length)].id;
      }
      else id = list[(list.findIndex((x) => x.id === id) + 1) % list.length].id;
      if (emptyLessons >= list.length) break; // 선택한 대상이 없는 과만 있을 때 무한 반복하지 않는다.
    }
    if (!signal.aborted) {
      session.current = null;
      setPlaying(false);
      if (!basic && 'mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    }
  }, [rate, source, stop, basic]);

  // 잠금화면/알림 컨트롤
  useEffect(() => {
    if (basic || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const step = (d: number) => {
      const list = listRef.current;
      if (!list.length) return;
      const i = Math.max(0, list.findIndex((x) => x.id === cur));
      void playFrom(list[(i + d + list.length) % list.length].id);
    };
    ms.setActionHandler('pause', stop);
    ms.setActionHandler('play', () => { if (currentId) void playFrom(currentId, true); });
    ms.setActionHandler('nexttrack', () => step(1));
    ms.setActionHandler('previoustrack', () => step(-1));
    return () => { (['pause', 'play', 'nexttrack', 'previoustrack'] as const).forEach((a) => ms.setActionHandler(a, null)); };
  }, [cur, currentId, playFrom, stop, basic]);

  useEffect(() => () => { session.current?.abort(); session.current = null; stopPassive(); }, []);

  const showEmpty = !range.loading && !range.failed && range.lessons.length === 0;
  return (
    <main className="p-4 pb-28 space-y-4">
      <h1 className="text-xl font-bold inline-flex items-center gap-2"><Icon name="headphones" size={22} className="text-brand" /> 편하게 듣기</h1>
      <p className="text-sm text-slate-600">모든 과의 본문·회화를 바로 듣고 반복할 수 있어요. 화면을 켜 둔 상태에서 사용해 주세요.</p>
      <p className="text-sm text-brand">전체 학습 대상: 본문+회화</p>

      {range.loading && <p role="status" className="text-sm text-slate-500">교재 목록을 불러오는 중이에요.</p>}
      {range.failed && <p role="status" className="text-sm text-slate-600">교재 목록을 불러오지 못했어요.</p>}
      {showEmpty && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center">
          <p className="text-sm text-slate-600">과 목록이 비어 있어요. 잠시 후 다시 시도해 주세요.</p>
        </div>
      )}
      {range.lessons.length > 0 && <LessonRange lessons={range.lessons} selected={range.selected} onChange={changeRange} />}
      {range.lessons.length > 0 && (
        <>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="반복 모드">
            {MODES.map((entry) => (
              <button key={entry.v} type="button" role="radio" aria-checked={mode === entry.v} onClick={() => setMode(entry.v)}
                className={'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ' + (mode === entry.v ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white')}>
                <Icon name={entry.icon} size={14} /> {entry.l}
              </button>
            ))}
          </div>
          {range.scope.length > 0 && (
            <label className="block text-sm font-semibold">
              재생할 과
              <select aria-label="재생할 과" value={currentId} onChange={(event) => { resetPlayback(); setCur(event.target.value); }}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal">
                {range.scope.map((lesson) => (
                  <option key={lesson.id} value={lesson.id}>{lesson.vol}권 {lesson.no}과 · {lesson.titleKo}</option>
                ))}
              </select>
            </label>
          )}
          <div className="flex items-center gap-2">
            {playing ? (
              <button type="button" className={btnBrand} onClick={stop}><Icon name="pause" size={16} /> 멈춤</button>
            ) : (
              <button type="button" className={btnBrand} disabled={!currentId} onClick={() => void playFrom(currentId, true)}>
                <Icon name="play" size={16} /> {paused ? '이어서 듣기' : '재생'}
              </button>
            )}
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={passiveLock} className="accent-brand"
                onChange={(event) => { setPassiveLock(event.target.checked); setUnlocked(false); }} />
              화면 이동 방지
            </label>
            {!currentId && <span role="status" className="text-xs text-slate-500">재생할 과를 선택해 주세요.</span>}
          </div>
          <p className="text-xs text-slate-500">켜고 재생하면 재생 중 터치를 막아요. 주머니에 넣어도 화면이 바뀌지 않아요.</p>
          {note && <p role="status" className="text-xs text-amber-800">{note}</p>}
        </>
      )}
      {playing && passiveLock && !unlocked && (
        <ScreenLock
          title={(() => { const lesson = range.lessons.find((item) => item.id === currentId); return lesson ? `${lesson.vol}권 ${lesson.no}과 · ${lesson.titleKo}` : ''; })()}
          onUnlock={() => setUnlocked(true)} />
      )}
      {!showEmpty && <Link to="/study" className="block text-center text-sm text-slate-500 underline">학습 메뉴</Link>}
    </main>
  );
}
