import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import BottomNav from './components/BottomNav';
import StudyPage from './pages/StudyPage';
import FlashcardsPage from './pages/FlashcardsPage';
import WordSheet from './components/WordSheet';
import TopBar from './components/TopBar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import PathPage from './pages/PathPage';
import LessonPage from './pages/LessonPage';
import MasteryPage from './pages/MasteryPage';
import ReviewPage from './pages/ReviewPage';
import DailyPage from './pages/DailyPage';
import PassivePage from './pages/PassivePage';
import SettingsPage from './pages/SettingsPage';
import AboutPage from './pages/AboutPage';
import HelpPage from './pages/HelpPage';
import { useSettingsStore } from './stores/useSettingsStore';
import InstallModal from './components/InstallModal';
import OfflineStatus from './components/OfflineStatus';
import { isBasicMode } from './lib/compatibility';
import { BasicModeNotice, BasicModeUnavailable } from './components/BasicMode';

export default function App() {
  const fontSize = useSettingsStore((s) => s.fontSize);
  const blueLight = useSettingsStore((s) => s.blueLight);
  const theme = useSettingsStore((s) => s.theme);
  const keepAwake = useSettingsStore((s) => s.keepAwake);
  const { pathname } = useLocation();
  const basic = isBasicMode();
  useEffect(() => {
    const el = document.documentElement;
    el.style.setProperty('--fs', fontSize === 'xl' ? '1.4' : fontSize === 'lg' ? '1.2' : '1');
    if (blueLight) el.setAttribute('data-bluelight', String(blueLight));
    else el.removeAttribute('data-bluelight');
  }, [fontSize, blueLight]);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => { document.documentElement.dataset.theme = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme; };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);
  useEffect(() => {
    if (!keepAwake || typeof navigator === 'undefined') return;
    const wakeLock = (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    if (!wakeLock) return;
    let lock: { release: () => Promise<void> } | null = null;
    let active = true;
    const request = async () => {
      if (!active || document.visibilityState !== 'visible') return;
      try { lock = await wakeLock.request('screen'); } catch { /* ignore */ }
    };
    void request();
    const onVisibility = () => { if (document.visibilityState === 'visible') void request(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => { active = false; document.removeEventListener('visibilitychange', onVisibility); void lock?.release().catch(() => undefined); };
  }, [keepAwake]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="mx-auto max-w-xl min-h-screen min-h-[100dvh]">
      <TopBar />
      <OfflineStatus compact />
      {basic && <BasicModeNotice />}
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/onboarding" element={<Navigate to="/" replace />} />
        <Route path="/path" element={<PathPage />} />
        <Route path="/lesson/:id" element={<LessonPage />} />
        <Route path="/lesson/:id/mastery" element={basic ? <BasicModeUnavailable feature="심화 학습" /> : <MasteryPage />} />
        <Route path="/review" element={basic ? <BasicModeUnavailable feature="심화 학습 복습" /> : <ReviewPage />} />
        <Route path="/study" element={<StudyPage />} />
        <Route path="/flashcards" element={<FlashcardsPage />} />
        <Route path="/daily" element={basic ? <BasicModeUnavailable feature="10분 데일리" /> : <DailyPage />} />
        <Route path="/passive" element={<PassivePage />} />
        <Route path="/help" element={<HelpPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/about" element={<AboutPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Footer />
      <BottomNav />
      <WordSheet />
      <InstallModal />
    </div>
  );
}
