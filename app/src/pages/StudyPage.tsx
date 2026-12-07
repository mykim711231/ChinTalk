import { Link, useSearchParams } from 'react-router-dom';
import { useLessonMeta } from '../hooks/useLessonMeta';
import { recommendLesson } from '../lib/recommend';
import { useProgressStore } from '../stores/useProgressStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import Icon from '../components/Icon';
import { Toggle } from '../components/ui';
import { isBasicMode } from '../lib/compatibility';
import { dueCards, useReviewStore } from '../stores/useReviewStore';

const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm flex items-center gap-3 p-4';

/** 학습 메뉴는 추천 과를 이어 학습하거나 교재 목차에서 과를 찾아 시작한다. */
export default function StudyPage() {
  const basic = isBasicMode();
  const { meta: loadedMeta, retry } = useLessonMeta();
  const meta = loadedMeta ?? [];
  const prog = useProgressStore();
  const dueCount = dueCards(useReviewStore((state) => state.cards)).length;
  const level = useSettingsStore((state) => state.level);
  const { koVoice, setKoVoice } = useSettingsStore();
  const [params] = useSearchParams();

  const rec = recommendLesson(meta, prog, level);
  const recent = meta.find((lesson) => lesson.id === prog.last && !prog.done[lesson.id]);
  const requested = meta.find((lesson) => lesson.id === params.get('id'));
  const lesson = requested ?? recent ?? rec;
  const done = meta.filter((item) => prog.done[item.id]).length;
  if (!meta.length) return (
    <main className="p-4 pb-28 space-y-3">
      <h1 className="text-xl font-bold">학습</h1>
      {loadedMeta === null ? <p role="status" className="text-sm text-slate-600">학습할 과를 불러오는 중…</p>
        : <div className="card space-y-2">
          <p role="status" className="text-sm text-slate-600">교재 목록을 불러오지 못했어요.</p>
          <button type="button" onClick={retry} className="min-h-11 rounded-full border border-brand px-3 text-sm font-semibold text-brand">교재 다시 불러오기</button>
        </div>}
      {!basic && dueCount > 0 && <Link to="/review" className={card}>심화 학습 복습 ({dueCount}장)</Link>}
    </main>
  );

  return (
    <main className="p-4 pb-28 space-y-3">
      <h1 className="text-xl font-bold">학습</h1>
      {lesson && <p className="text-sm text-slate-600"><b className="text-slate-800">{lesson.vol}권 {lesson.no}과 · {lesson.titleKo}</b>부터 학습해요. 다른 과는 <Link to="/path" className="text-brand underline">교재 목차</Link>에서 고르세요.</p>}

      {basic ? (
        <Link to={lesson ? `/lesson/${lesson.id}` : '/path'} className={card}>
          <Icon name="map" size={26} className="text-brand flex-none" />
          <span className="min-w-0 flex-1"><b className="block">교재 학습</b><span className="block text-xs text-slate-500">기본·응용 대화, 단어와 문법 전체 듣기</span></span>
          <Icon name="chevronRight" size={18} className="text-slate-400" />
        </Link>
      ) : <>
        <Link to={lesson ? `/daily?id=${lesson.id}` : '/daily'} className={card}>
          <Icon name="timer" size={26} className="text-brand flex-none" />
          <span className="min-w-0 flex-1"><b className="block">10분 데일리</b><span className="block text-xs text-slate-500">6단계 타이머로 듣고 따라 해요.</span></span>
          <Icon name="chevronRight" size={18} className="text-slate-400" />
        </Link>
        <Link to={lesson ? `/lesson/${lesson.id}/mastery` : '/path'} className={card}>
          <Icon name="target" size={26} className="text-brand flex-none" />
          <span className="min-w-0 flex-1"><b className="block">심화 학습</b><span className="block text-xs text-slate-500">듣고 이해 → 떠올리기 → 따라 말하기</span></span>
          <Icon name="chevronRight" size={18} className="text-slate-400" />
        </Link>
        <Link to="/review" className={card}>
          <Icon name="repeat" size={26} className="text-brand flex-none" />
          <span className="min-w-0 flex-1"><b className="block">심화 학습 복습{dueCount ? ` (${dueCount}장)` : ''}</b><span className="block text-xs text-slate-500">다시 확인할 문장을 복습해요.</span></span>
          <Icon name="chevronRight" size={18} className="text-slate-400" />
        </Link>
      </>}

      <Link to="/passive" className={card}>
        <Icon name="headphones" size={26} className="text-brand flex-none" />
        <span className="min-w-0 flex-1"><b className="block">편하게 듣기</b><span className="block text-xs text-slate-500">마지막으로 들은 과부터 이어 들어요.</span></span>
        <Icon name="chevronRight" size={18} className="text-slate-400" />
      </Link>
      <Link to={lesson ? `/flashcards?id=${lesson.id}` : '/flashcards'} className={card}>
        <Icon name="book" size={26} className="text-brand flex-none" />
        <span className="min-w-0 flex-1"><b className="block">플래시카드</b><span className="block text-xs text-slate-500">기본·응용 대화와 주요·묶음 단어를 복습해요.</span></span>
        <Icon name="chevronRight" size={18} className="text-slate-400" />
      </Link>

      <div className={card}>
        <span className="min-w-0 flex-1"><b className="block">한글 음성</b><span className="block text-xs text-slate-500">10분 데일리·편하게 듣기에서 중국어와 한국어 뜻을 함께 들어요.</span></span>
        <Toggle label="한글 음성" on={koVoice} onClick={() => setKoVoice(!koVoice)} />
      </div>
      <p className="text-center text-xs text-slate-400">완료 {done}/{meta.length}과</p>
    </main>
  );
}
