import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import InviteQrModal from '../components/InviteQrModal';
import { isInAppBrowser, isIOS, isStandalone, openInChromeUrl } from '../lib/inapp';
import { SERIES_GROUPS, seemsInstalled, seriesIconUrl, seriesUrl, type SeriesApp } from '../lib/series';

function AppRow({ app, online, inApp, onQr }: { app: SeriesApp; online: boolean; inApp: boolean; onQr: () => void }) {
  const [iconFailed, setIconFailed] = useState(false);
  const url = seriesUrl(app);
  const installed = seemsInstalled(app);
  const href = inApp && !installed ? openInChromeUrl(url) : url;

  return (
    <li className="flex flex-wrap items-center gap-2 px-3 py-3">
      {iconFailed ? (
        <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand text-lg font-bold text-white">{app.langKo[0]}</span>
      ) : (
        <img src={seriesIconUrl(app)} alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-xl" onError={() => setIconFailed(true)} />
      )}
      <div className="min-w-0 flex-1 break-words">
        <b className="block">{app.name}</b>
        <span className="text-sm text-slate-500">{app.langKo} 회화</span>
      </div>
      {online ? (
        <a href={href} target={isStandalone() || installed ? '_blank' : undefined} rel="noopener" aria-label={`${app.name} 열기`}
          className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-brand px-3 text-sm font-semibold text-white">열기</a>
      ) : (
        <button type="button" disabled aria-label={`${app.name} 열기`} className="min-h-11 shrink-0 rounded-full border border-slate-200 px-3 text-sm text-slate-500">열기</button>
      )}
      <button type="button" aria-haspopup="dialog" aria-label={`${app.name} QR 코드`} onClick={onQr}
        className="min-h-11 shrink-0 rounded-full border border-slate-300 px-3 text-sm font-semibold">QR</button>
    </li>
  );
}

export default function SeriesPage() {
  const [online, setOnline] = useState(navigator.onLine);
  const [qr, setQr] = useState<SeriesApp | null>(null);
  const inApp = isInAppBrowser();

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return (
    <main className="space-y-5 p-4 pb-28">
      <Link to="/settings" className="text-sm text-slate-600">← 설정</Link>
      <h1 className="text-xl font-bold">Speak 앱 모음</h1>
      {!online && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">다른 앱을 열려면 인터넷에 연결해 주세요.</p>}
      {inApp.kind && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {inApp.label} 안에서는 설치와 음성이 제한돼요. {isIOS() ? 'Safari에서 열어 주세요.' : '열기를 누르면 Chrome으로 연결돼요.'}
        </p>
      )}
      {SERIES_GROUPS.map(({ id, title, apps }) => (
        <section key={id} aria-labelledby={`series-${id}`} className="space-y-2">
          <h2 id={`series-${id}`} className="text-lg font-bold">{title} ({apps.length}앱)</h2>
          <ul className="card divide-y divide-slate-200 !p-0">
            {apps.map((app) => <AppRow key={app.name} app={app} online={online} inApp={!!inApp.kind} onQr={() => setQr(app)} />)}
          </ul>
        </section>
      ))}
      <details className="card">
        <summary className="cursor-pointer font-semibold">언어별 음성 기준</summary>
        <ul className="mt-2 divide-y divide-slate-200 text-sm">
          {SERIES_GROUPS.flatMap(({ apps }) => apps).map((app) => (
            <li key={app.name} className="space-y-0.5 py-2">
              <p><b>{app.langKo}</b> <span className="text-slate-500">· {app.name}</span></p>
              <p className="text-slate-600">대표 표준 {app.standard} · 발음 표기 {app.reading}</p>
              <p className="text-slate-600">기기 음성 {app.ttsLocale} · Windows 언어 {app.windowsLang}</p>
            </li>
          ))}
        </ul>
      </details>
      {qr && <InviteQrModal url={seriesUrl(qr)} appName={qr.name} onClose={() => setQr(null)} />}
    </main>
  );
}
