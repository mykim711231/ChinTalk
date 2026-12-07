import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon';
import { useResumeNav } from '../hooks/useResumeNav';

const items = [
  { to: '/', label: '홈', icon: 'home' },
  { to: '/path', label: '목차', icon: 'book' },
  { to: '/search', label: '검색', icon: 'search' },
  { to: '/study', label: '학습', icon: 'target' },
  { to: '/settings', label: '설정', icon: 'settings' },
];

const STUDY = /^\/(study|flashcards|daily|passive|review|lesson\/[^/]+\/mastery)(?:\/|$)/;

export default function BottomNav() {
  const { pathname } = useLocation();
  const { navRef, revision } = useResumeNav();

  return (
    <nav key={revision} ref={navRef} data-app-bottom-nav aria-label="하단 메뉴" className="fixed bottom-0 inset-x-0 z-30 [transform:translateZ(0)] bg-white border-t border-slate-200 pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-xl flex">
        {items.map((i) => (
          <Link key={i.to} to={i.to} aria-current={pathname === i.to ? 'page' : i.to === '/study' && STUDY.test(pathname) ? 'location' : i.to === '/path' && pathname.startsWith('/lesson/') && !STUDY.test(pathname) ? 'location' : i.to === '/settings' && pathname.startsWith('/settings/') ? 'location' : undefined}
            className={`flex-1 py-2 text-center text-xs ${pathname === i.to || (i.to === '/study' && STUDY.test(pathname)) || (i.to === '/path' && pathname.startsWith('/lesson/') && !STUDY.test(pathname)) || (i.to === '/settings' && pathname.startsWith('/settings/')) ? 'text-brand font-semibold' : 'text-slate-500'}`}>
            <Icon name={i.icon} className="mx-auto mb-0.5" size={22} />
            {i.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
