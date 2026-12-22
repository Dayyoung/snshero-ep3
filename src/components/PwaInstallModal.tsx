import React, { useEffect, useId, useState } from 'react';
import { AlertTriangle, Monitor, Smartphone, X } from 'lucide-react';
import { getPwaPlatform, isInAppBrowser, type PwaPlatform } from '../lib/pwaInstall';

export interface PwaInstallModalProps {
  lang: 'ko' | 'en';
  onClose: () => void;
  appName?: string;
}

interface GuideStep {
  step: string;
  title: string;
  desc: string;
}

export const PwaInstallModal: React.FC<PwaInstallModalProps> = ({
  lang,
  onClose,
  appName,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const [tab, setTab] = useState<PwaPlatform>(() => getPwaPlatform());
  const inApp = isInAppBrowser();
  const resolvedAppName = appName || (isKo ? '눈히어로' : 'SNSHero');

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const iosSteps: GuideStep[] = [
    {
      step: '1',
      title: isKo ? 'Safari 브라우저에서 열기' : 'Open in Safari Browser',
      desc: isKo
        ? '카카오톡·인스타그램 등 인앱 브라우저라면 먼저 우측 메뉴에서 [Safari로 열기]를 선택하세요.'
        : 'If you are in an in-app browser, open the menu and choose "Open in Safari" first.',
    },
    {
      step: '2',
      title: isKo ? '공유 버튼(□↑) 누르기' : 'Tap the Share Button (□↑)',
      desc: isKo
        ? '화면 하단(또는 상단 주소창 옆)의 네모 위 화살표 모양 공유 아이콘을 누르세요.'
        : 'Tap the Share icon (square with an upward arrow) in the bottom or top toolbar.',
    },
    {
      step: '3',
      title: isKo ? '「홈 화면에 추가」 → 「추가」' : 'Tap "Add to Home Screen" → "Add"',
      desc: isKo
        ? '목록을 아래로 내려 「홈 화면에 추가」를 누른 뒤 오른쪽 위 「추가」를 누르면 앱으로 설치됩니다.'
        : 'Scroll down, tap "Add to Home Screen", then tap "Add" in the top-right corner.',
    },
  ];

  const androidSteps: GuideStep[] = [
    {
      step: '1',
      title: isKo ? 'Chrome 또는 삼성 인터넷 메뉴 열기' : 'Open Browser Menu (⋮ or ≡)',
      desc: isKo
        ? '브라우저 오른쪽 위 점 3개(⋮) 또는 하단 줄 3개(≡) 메뉴 버튼을 누르세요.'
        : 'Tap the 3-dot (⋮) menu in Chrome or the 3-line (≡) menu in Samsung Internet.',
    },
    {
      step: '2',
      title: isKo ? '「앱 설치」 또는 「홈 화면에 추가」 선택' : 'Select "Install app" or "Add to Home screen"',
      desc: isKo
        ? '메뉴에서 「앱 설치」 또는 「홈 화면에 추가」 항목을 찾아 눌러주세요.'
        : 'Find and tap "Install app" or "Add to Home screen" in the browser menu.',
    },
    {
      step: '3',
      title: isKo ? '「설치」 확인 후 홈 화면 실행' : 'Confirm "Install" & Launch from Home Screen',
      desc: isKo
        ? '설치 팝업에서 「설치」를 누르면 홈 화면에 아이콘이 생성되어 독립형 앱으로 실행됩니다.'
        : 'Tap "Install" to add the icon. Launching it opens the app cleanly without browser bars.',
    },
  ];

  const desktopSteps: GuideStep[] = [
    {
      step: '1',
      title: isKo ? 'Chrome 또는 Edge 주소창 오른쪽 확인' : 'Check the Right Side of the Address Bar',
      desc: isKo
        ? '주소창 오른쪽 끝에 있는 모니터/다운로드 모양의 「앱 설치」 아이콘을 클릭하세요.'
        : 'Click the install icon (monitor/download badge) on the right side of the Chrome or Edge address bar.',
    },
    {
      step: '2',
      title: isKo ? '또는 브라우저 메뉴(⋮) → 「저장 및 공유」' : 'Or Open Browser Menu (⋮) → "Cast, save, and share"',
      desc: isKo
        ? '아이콘이 보이지 않으면 우측 상단 메뉴(⋮)에서 「페이지 앱으로 설치」 또는 「바로가기 만들기」를 선택하세요.'
        : 'If the icon is hidden, open the browser menu (⋮) and choose "Install page as app" or "Create shortcut".',
    },
    {
      step: '3',
      title: isKo ? '「설치」 클릭으로 바탕화면/독 실행' : 'Click "Install" to Launch in Standalone Window',
      desc: isKo
        ? '설치 후 바탕화면이나 앱 런처에서 별도 창으로 즉시 실행할 수 있습니다.'
        : 'Once installed, launch it anytime as a standalone desktop window from your Dock or Desktop.',
    },
  ];

  const steps = tab === 'ios' ? iosSteps : tab === 'android' ? androidSteps : desktopSteps;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#231e19]/65 p-3 sm:p-5"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      data-testid="pwa-install-guide-modal"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-sm border-2 border-[#231e19] bg-[#faf7f0] font-mono text-[#231e19] shadow-[6px_6px_0_#231e19]"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#231e19] bg-[#efe8d6] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-[#9f1d20]">
              <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isKo ? 'PWA 홈 화면 앱 설치' : 'PWA Home Screen Install'}</span>
            </div>
            <h2 id={titleId} className="mt-0.5 break-keep text-base font-black text-[#231e19] sm:text-lg">
              {isKo ? `${resolvedAppName} 홈 화면에 추가` : `Install ${resolvedAppName} App`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="pwa-install-modal-close"
            aria-label={isKo ? '닫기' : 'Close'}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] text-[#231e19] transition hover:bg-[#ddd7c2]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {inApp && (
            <div
              role="note"
              data-testid="pwa-inapp-warning"
              className="flex items-start gap-2.5 rounded-sm border-2 border-[#9f1d20] bg-[#fdf1f0] p-3 text-xs leading-relaxed text-[#5c1618]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#9f1d20]" aria-hidden="true" />
              <div>
                <div className="font-black">
                  {isKo ? '인앱 브라우저가 감지되었습니다' : 'In-App Browser Detected'}
                </div>
                <div className="mt-0.5">
                  {isKo
                    ? '카카오톡·인스타그램·네이버 앱 내부 브라우저에서는 홈 화면 설치가 제한될 수 있습니다. Safari 또는 Chrome 브라우저로 연 뒤 설치해 주세요.'
                    : 'Home screen installation may be blocked inside in-app browsers. Please open this page in Safari or Chrome first.'}
                </div>
              </div>
            </div>
          )}

          <p className="break-keep text-xs leading-relaxed text-[#4a4037]">
            {isKo
              ? '홈 화면에 앱을 추가하면 브라우저 주소창 없이 전체화면 앱처럼 빠르게 실행하고, 세이브 데이터도 안전하게 유지됩니다.'
              : 'Add the app to your home screen to launch quickly in a clean standalone window without browser bars.'}
          </p>

          {/* OS Tab Switcher */}
          <div className="grid grid-cols-3 gap-1.5 rounded-sm border-2 border-[#231e19] bg-[#e9dfc9] p-1">
            {(
              [
                { id: 'ios' as const, label: isKo ? 'iOS (Safari)' : 'iOS Safari' },
                { id: 'android' as const, label: isKo ? 'Android' : 'Android' },
                { id: 'desktop' as const, label: isKo ? 'PC (Chrome)' : 'PC / Mac' },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`pwa-tab-${item.id}`}
                  onClick={() => setTab(item.id)}
                  aria-pressed={active}
                  className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-sm px-2 text-[11px] font-black transition sm:text-xs ${
                    active
                      ? 'border border-[#231e19] bg-[#231e19] text-[#f5d27a]'
                      : 'text-[#231e19] hover:bg-[#faf7f0]/70'
                  }`}
                >
                  {item.id === 'desktop' ? (
                    <Monitor className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Steps */}
          <div className="space-y-2">
            {steps.map((s) => (
              <div
                key={s.step}
                className="flex items-start gap-3 rounded-sm border border-[#231e19]/30 bg-[#fdfcfc] p-3"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border border-[#231e19] bg-[#f5d27a] text-xs font-black text-[#231e19]">
                  {s.step}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-black text-[#231e19] sm:text-sm">{s.title}</div>
                  <p className="mt-1 break-keep text-[11px] leading-relaxed text-[#4a4037] sm:text-xs">
                    {s.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t-2 border-[#231e19] bg-[#efe8d6] px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            data-testid="pwa-install-modal-confirm"
            className="min-h-[44px] w-full cursor-pointer rounded-sm border-2 border-[#231e19] bg-[#9f1d20] px-5 text-xs font-black text-[#fdfcfc] transition hover:bg-[#b4252a] sm:w-auto sm:text-sm"
          >
            {isKo ? '확인' : 'Got It'}
          </button>
        </div>
      </div>
    </div>
  );
};
