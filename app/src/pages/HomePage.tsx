import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LEVEL_NAMES } from '../lib/contentLoader';
import { useLessonMeta } from '../hooks/useLessonMeta';
import { recommendLesson } from '../lib/recommend';
import { useHighlightStore } from '../stores/useHighlightStore';
import { isInAppBrowser, isIOS, isStandalone } from '../lib/inapp';
import { calcStreak, useProgressStore } from '../stores/useProgressStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import Icon from '../components/Icon';
import InviteQrModal from '../components/InviteQrModal';
import VoiceSetupBanner from '../components/VoiceSetupBanner';
import { isBasicMode } from '../lib/compatibility';
import { dueCards, useReviewStore } from '../stores/useReviewStore';

const LEVEL_ICONS = ['sprout', 'layers', 'mountain', 'award'];
const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm';
const cardLink = `${card} flex items-center gap-3 p-4`;

export default function HomePage() {
  const basic = isBasicMode();
  const { meta: loadedMeta, retry } = useLessonMeta();
  const meta = loadedMeta ?? [];
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState(false);
  const appUrl = window.location.origin + import.meta.env.BASE_URL;
  const prog = useProgressStore();
  const dueCount = dueCards(useReviewStore((st) => st.cards)).length;
  const { done, last, passiveLast } = prog;
  const level = useSettingsStore((s) => s.level);
  const marks = useHighlightStore((s) => s.marks);
  const streak = calcStreak(prog.days);
  const rec = recommendLesson(meta, prog, level);
  const mv = Object.values(marks);
  const cnt = { green: mv.filter((c) => c === 'green').length, yellow: mv.filter((c) => c === 'yellow').length, red: mv.filter((c) => c === 'red').length };
  const sum = cnt.green + cnt.yellow + cnt.red;
  const rate = (n: number) => (sum ? Math.round((n / sum) * 100) : 0);
  const lv = meta.filter((m) => m.level === level);
  const doneCount = lv.filter((m) => done[m.id]).length;
  const inApp = isInAppBrowser();
  const lastIndex = meta.findIndex((item) => item.id === last);
  const lastLesson = meta[lastIndex];
  const next = lastLesson && !done[lastLesson.id] ? lastLesson
    : (lastLesson && meta.slice(lastIndex + 1).find((item) => !done[item.id]))
      || lv.find((item) => !done[item.id]) || meta.find((item) => !done[item.id]) || lv[0] || meta[0];
  const passive = meta.find((item) => item.id === passiveLast);
  const volumes = new Set(meta.map((item) => item.vol)).size;
  const totalDone = meta.filter((item) => done[item.id]).length;
  const totalPct = meta.length ? Math.round((totalDone / meta.length) * 100) : 0;
  const showDaily = loadedMeta?.length !== 0;
  const showReview = !basic && dueCount > 0;

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { /* ignore */ }
  };

  return (
    <main className="space-y-4 p-4 pb-28">
      <VoiceSetupBanner locale="zh-CN" languageLabel="중국어" settingsTo="/settings?voice=setup" />
      {inApp.kind && (
        <div role="alert" className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm">
          <p className="inline-flex items-center gap-1.5 font-bold"><Icon name="alert" size={16} /> {inApp.label} 안의 브라우저로 열렸어요</p>
          <p className="text-slate-700">음성 재생과 설치가 제한될 수 있어요. 주소를 복사해 Chrome 또는 Safari에서 열어 주세요.</p>
          <button type="button" onClick={() => void copyUrl()} className="rounded-full bg-brand px-3 py-1.5 text-sm font-semibold text-white">
            {copied ? '복사했어요' : '주소 복사'}
          </button>
        </div>
      )}

      {loadedMeta?.length === 0 && <div className="card space-y-2">
        <p role="status" className="text-sm text-slate-600">교재 목록을 불러오지 못했어요.</p>
        <button type="button" onClick={retry} className="min-h-11 rounded-full border border-brand px-3 text-sm font-semibold text-brand">교재 다시 불러오기</button>
      </div>}

      <section className="rounded-2xl bg-brand p-5 text-white shadow-sm">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm opacity-80">중국어 구조화 듣기</p>
            <h1 className="mt-1 break-keep text-3xl font-extrabold leading-tight">대화로 배우는 중국어</h1>
          </div>
          <button type="button" aria-haspopup="dialog" aria-label="QR 코드로 앱 공유" onClick={() => setQr(true)} className="flex min-h-14 min-w-14 flex-none flex-col items-center justify-center rounded-xl bg-white/20 px-2 text-xs font-semibold">
            <Icon name="qr" size={26} /> QR
          </button>
        </div>
        <p className="mt-2 break-keep text-base leading-snug opacity-95">실제 대화를 듣고, 한자와 병음·뜻을 익힌 뒤 소리 내어 따라 말해 보세요.</p>
      </section>

      <nav aria-label="주요 학습" className="space-y-2.5">
        <Link to={next ? `/lesson/${next.id}` : '/path'} className="flex min-h-14 items-center gap-4 rounded-2xl border-2 border-brand bg-white px-5 py-2 text-brand shadow-sm">
          <Icon name="play" size={30} className="flex-none" />
          <span className="min-w-0 flex-1">
            <b className="block text-xl font-extrabold">{last ? '이어서 배우기' : '처음부터 배우기'}</b>
            {next && <span className="block truncate text-sm text-slate-600">{next.vol}권 {next.no}과 · {next.titleKo}</span>}
          </span>
          <Icon name="chevronRight" size={24} className="flex-none opacity-80" />
        </Link>
        <Link to="/path" className="flex min-h-14 items-center gap-4 rounded-2xl border-2 border-brand bg-white px-5 py-2 text-brand shadow-sm">
          <Icon name="book" size={30} className="flex-none" />
          <span className="min-w-0 flex-1">
            <b className="block text-xl font-extrabold">교재 목차</b>
            <span className="block text-sm text-slate-600">{volumes ? `${volumes}권 · ${meta.length}과에서 골라 배우기` : '권·과를 골라 배우기'}</span>
          </span>
          <Icon name="chevronRight" size={24} className="flex-none opacity-80" />
        </Link>
        <Link to="/passive" className="flex min-h-14 items-center gap-4 rounded-2xl border-2 border-brand bg-white px-5 py-2 text-brand shadow-sm">
          <Icon name="headphones" size={30} className="flex-none" />
          <span className="min-w-0 flex-1">
            <b className="block text-xl font-extrabold">편하게 듣기</b>
            <span className="block truncate text-sm text-slate-600">{passive ? `${passive.vol}권 ${passive.no}과부터 이어 듣기` : '기본·응용 대화를 차례로 들려줘요.'}</span>
          </span>
          <Icon name="chevronRight" size={24} className="flex-none opacity-80" />
        </Link>
      </nav>

      {!isStandalone() && !inApp.kind && (
        <button type="button" aria-haspopup="dialog" onClick={() => window.dispatchEvent(new Event('open-install-guide'))} className={`${card} flex w-full items-center gap-3 p-3 text-left text-sm`}>
          <Icon name="download" size={20} className="flex-none text-brand" />
          <span className="flex-1"><b>앱으로 설치하세요.</b>{' '}<span className="text-slate-500">{isIOS() ? 'Safari 공유 → 홈 화면에 추가' : '브라우저 메뉴 → 홈 화면에 추가'}</span></span>
          <Icon name="chevronRight" size={16} className="text-slate-400" />
        </button>
      )}

      <span aria-label={`연속 학습 ${streak}일`} className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-sm font-semibold text-brand">
        <Icon name="flame" size={16} /> 연속 학습 {streak}일
      </span>

      <details className={`${card} group`}>
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 text-base font-semibold text-slate-700">
          <Icon name="apps" size={22} className="flex-none text-brand" />
          <span className="flex-1">다른 학습·기록</span>
          <Icon name="chevronRight" size={18} className="text-slate-400 transition-transform group-open:rotate-90" />
        </summary>
        <div className="space-y-5 border-t border-slate-200 p-3">
          {(showDaily || showReview) && <section aria-labelledby="home-today" className="space-y-3">
            <h2 id="home-today" className="px-1 text-sm font-bold text-slate-500">오늘 할 일</h2>
            {showReview && <Link to="/review" className={cardLink}>
              <Icon name="repeat" size={24} className="flex-none text-brand" />
              <span className="min-w-0 flex-1"><b className="block">심화 학습 복습 {dueCount}장</b><span className="block text-sm text-slate-500">다시 확인할 문장을 복습해요.</span></span>
              <Icon name="chevronRight" size={16} className="text-slate-400" />
            </Link>}
            {showDaily && <Link to={basic ? (rec ? `/lesson/${rec.id}` : '/path') : (rec ? `/daily?id=${rec.id}` : '/daily')} className={cardLink}>
              <Icon name="timer" size={24} className="flex-none text-brand" />
              <span className="min-w-0 flex-1"><b className="block">{basic ? '오늘의 기본 학습' : '오늘의 10분 데일리'}</b><span className="block truncate text-sm text-slate-500">{rec ? `추천: ${rec.vol}권 ${rec.no}과 · ${rec.titleKo}` : '불러오는 중…'}</span></span>
              <Icon name="chevronRight" size={16} className="text-slate-400" />
            </Link>}
            {lastLesson && <Link to={`/lesson/${lastLesson.id}${basic ? '' : '/mastery'}`} className={cardLink}>
              <Icon name="target" size={24} className="flex-none text-brand" />
              <span className="min-w-0 flex-1"><b className="block">{basic ? '최근 학습' : '심화 학습 이어하기'}</b><span className="block truncate text-sm text-slate-500">{lastLesson.vol}권 {lastLesson.no}과 · {lastLesson.titleKo}</span></span>
              <Icon name="chevronRight" size={16} className="text-slate-400" />
            </Link>}
          </section>}

          <section aria-labelledby="home-lookup" className="space-y-3">
            <h2 id="home-lookup" className="px-1 text-sm font-bold text-slate-500">찾아보기</h2>
            <Link to="/search" className={cardLink}>
              <Icon name="search" size={24} className="flex-none text-brand" />
              <span className="min-w-0 flex-1"><b className="block">검색</b><span className="block text-sm text-slate-500">한자·병음·한국어 뜻으로 단어를 찾아요.</span></span>
              <Icon name="chevronRight" size={16} className="text-slate-400" />
            </Link>
          </section>

          <section aria-labelledby="home-progress" className="space-y-3">
            <h2 id="home-progress" className="px-1 text-sm font-bold text-slate-500">학습 기록</h2>
            {meta.length > 0 && <>
              <div className={`${card} p-4`}>
                <div className="flex items-baseline justify-between gap-2"><h3 className="font-bold">전체 학습 진도</h3><span className="text-sm text-slate-500">{totalDone}/{meta.length}과 ({totalPct}%)</span></div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200" aria-hidden="true"><div className="h-full bg-brand" style={{ width: `${totalPct}%` }} /></div>
                <p className="mt-2 text-xs text-slate-500">
                  {LEVEL_NAMES[level]} · {doneCount}/{lv.length}과
                  {lastLesson && <> · 최근 학습 <Link to={`/lesson/${lastLesson.id}`} className="text-brand underline">{lastLesson.vol}권 {lastLesson.no}과</Link></>}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[1, 2, 3, 4].map((n) => {
                  const all = meta.filter((m) => m.level === n);
                  const d = all.filter((m) => done[m.id]).length;
                  return <Link key={n} to={`/path?level=${n}`} className={`${card} flex items-center gap-2 p-3`}>
                    <Icon name={LEVEL_ICONS[n - 1]} size={20} className="flex-none text-brand" />
                    <span className="min-w-0"><b className="block text-sm">{LEVEL_NAMES[n]}</b><span className="text-xs text-slate-500">{d}/{all.length}과</span></span>
                  </Link>;
                })}
              </div>
            </>}
            <div className={`${card} p-4`} aria-label="이해도 달성률">
              <h3 className="font-bold">이해도 달성률</h3>
              {sum === 0 ? <p className="mt-1 text-sm text-slate-500">본문 문장의 동그라미를 눌러 이해도를 표시해 보세요.</p> : <>
                <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-slate-200" role="img" aria-label={`초록 ${rate(cnt.green)}%, 노랑 ${rate(cnt.yellow)}%, 빨강 ${rate(cnt.red)}%`}>
                  <div className="bg-green-600" style={{ width: `${rate(cnt.green)}%` }} /><div className="bg-yellow-500" style={{ width: `${rate(cnt.yellow)}%` }} /><div className="bg-red-600" style={{ width: `${rate(cnt.red)}%` }} />
                </div>
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm"><li>이해 {rate(cnt.green)}%</li><li>헷갈림 {rate(cnt.yellow)}%</li><li>다시 보기 {rate(cnt.red)}%</li></ul>
              </>}
            </div>
          </section>
        </div>
      </details>
      {qr && <InviteQrModal url={appUrl} onClose={() => setQr(false)} />}
    </main>
  );
}
