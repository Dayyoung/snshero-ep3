import React, { useCallback, useEffect, useId, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCircle2,
  Monitor,
  Smartphone,
  X,
} from 'lucide-react';
import { type PwaPlatform, usePwaInstall } from '../lib/pwaInstall';
import {
  getNotificationPermissionState,
  getStoredPushToken,
  isRealVapidSubscriptionToken,
  loadSubscribers,
  requestPushTokenAndPermission,
  upsertSubscriber,
} from '../quest/mailboxStore';

export interface PwaPushSetupModalProps {
  lang: 'ko' | 'en';
  playerName: string;
  onClose: () => void;
  onSubscribed?: (info: {
    token: string;
    permission: NotificationPermission | 'unsupported';
    isVapid: boolean;
    sheetSynced: boolean;
  }) => void;
}

interface GuideStep {
  step: string;
  title: string;
  desc: string;
}

export const PwaPushSetupModal: React.FC<PwaPushSetupModalProps> = ({
  lang,
  playerName,
  onClose,
  onSubscribed,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const pwa = usePwaInstall();

  const [tab, setTab] = useState<PwaPlatform>(() => pwa.platform);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState(),
  );
  const [storedToken, setStoredToken] = useState<string>(() => getStoredPushToken());
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'ok' | 'warn' | 'err' } | null>(
    null,
  );

  const isVapidToken = isRealVapidSubscriptionToken(storedToken);
  const isRegistered = Boolean(
    storedToken &&
      loadSubscribers().some(
        (s) => s.pushToken === storedToken || (s.pushPermission === 'granted' && s.pushToken),
      ),
  );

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

  const handleEnablePush = useCallback(async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const { token, permission: nextPerm, isVapid } = await requestPushTokenAndPermission();
      setPermission(nextPerm);
      setStoredToken(token);

      if (nextPerm === 'denied') {
        setStatusMsg({
          text: isKo
            ? '알림 권한이 차단되어 있습니다. 브라우저/기기 설정에서 알림을 허용한 뒤 다시 시도해 주세요.'
            : 'Notifications are blocked. Allow notifications in your browser/device settings and try again.',
          tone: 'err',
        });
        return;
      }

      if (nextPerm === 'unsupported') {
        setStatusMsg({
          text: isKo
            ? '현재 브라우저는 시스템 푸시 알림을 지원하지 않습니다. 홈 화면에 앱 설치(PWA) 후 실행하면 알림을 받을 수 있습니다.'
            : 'This browser does not support system notifications. Install the PWA to your home screen first.',
          tone: 'warn',
        });
        return;
      }

      const rec = await upsertSubscriber({
        playerName: playerName || (isKo ? '카단' : 'Kadan'),
        pushToken: token,
        pushPermission: nextPerm,
        lang,
      });

      onSubscribed?.({
        token,
        permission: nextPerm,
        isVapid,
        sheetSynced: rec.sheetSynced,
      });

      if (nextPerm === 'granted') {
        setStatusMsg({
          text: isKo
            ? `${isVapid ? 'W3C VAPID 푸시 토큰 발급 및 ' : '기기 푸시 토큰 발급 및 '}구글 등록 완료! (${rec.sheetSynced ? '구글 시트 즉시 동기화됨' : '로컬/어드민 목록 저장됨'})`
            : `${isVapid ? 'W3C VAPID push token' : 'Push token'} registered! (${rec.sheetSynced ? 'Synced to Google Sheets' : 'Saved to subscriber registry'})`,
          tone: 'ok',
        });
      } else {
        setStatusMsg({
          text: isKo
            ? '알림 허용 팝업에서 "허용"을 선택하면 서버 푸시 토큰이 즉시 등록됩니다.'
            : 'Select "Allow" in the notification prompt to register your server push token.',
          tone: 'warn',
        });
      }
    } catch {
      setStatusMsg({
        text: isKo
          ? '푸시 알림 설정 중 오류가 발생했습니다. 다시 시도해 주세요.'
          : 'Failed to configure push notifications. Please try again.',
        tone: 'err',
      });
    } finally {
      setBusy(false);
    }
  }, [isKo, lang, onSubscribed, playerName]);

  const handleInstallThenPromptPush = useCallback(async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      if (pwa.canNativePrompt) {
        const outcome = await pwa.install();
        if (outcome === 'accepted') {
          setBusy(false);
          await handleEnablePush();
          return;
        }
        if (outcome === 'dismissed') {
          setStatusMsg({
            text: isKo
              ? '홈 화면 설치가 취소되었습니다. 아래 2단계에서 푸시 알림만 먼저 허용할 수도 있습니다.'
              : 'Home screen install dismissed. You can still allow push notifications in Step 2 below.',
            tone: 'warn',
          });
          return;
        }
      }
      await handleEnablePush();
    } finally {
      setBusy(false);
    }
  }, [handleEnablePush, isKo, pwa]);

  const iosSteps: GuideStep[] = [
    {
      step: '1',
      title: isKo ? 'Safari 브라우저에서 열기' : 'Open in Safari Browser',
      desc: isKo
        ? '카카오톡·인스타그램 등 인앱 브라우저라면 먼저 [Safari로 열기]를 눌러주세요.'
        : 'If you are in an in-app browser, choose "Open in Safari" first.',
    },
    {
      step: '2',
      title: isKo ? '공유(□↑) → 「홈 화면에 추가」' : 'Share (□↑) → "Add to Home Screen"',
      desc: isKo
        ? '공유 아이콘을 누른 뒤 목록에서 「홈 화면에 추가」 → 「추가」를 눌러 앱을 설치하세요.'
        : 'Tap Share, select "Add to Home Screen", then tap "Add".',
    },
    {
      step: '3',
      title: isKo ? '설치한 앱 아이콘 실행 후 알림 허용' : 'Open Installed App & Allow Notifications',
      desc: isKo
        ? 'iOS는 홈 화면에 추가된 앱(PWA)에서 아래 [푸시 알림 허용하기]를 눌러야 푸시를 받을 수 있습니다.'
        : 'On iOS, open the home screen app and tap "Allow Push Notifications" below.',
    },
  ];

  const androidSteps: GuideStep[] = [
    {
      step: '1',
      title: isKo ? 'Chrome 메뉴(⋮) → 「앱 설치」' : 'Chrome Menu (⋮) → "Install app"',
      desc: isKo
        ? '브라우저 우측 상단 메뉴(⋮)에서 「앱 설치」 또는 「홈 화면에 추가」를 눌러 설치하세요.'
        : 'Tap the 3-dot menu (⋮) and choose "Install app" or "Add to Home screen".',
    },
    {
      step: '2',
      title: isKo ? '아래 「푸시 알림 허용하기」 클릭' : 'Tap "Allow Push Notifications" Below',
      desc: isKo
        ? '설치 후 알림 허용 팝업에서 「허용」을 누르면 구글 서버 푸시 토큰이 자동 등록됩니다.'
        : 'Tap "Allow" on the notification popup to register your server push token.',
    },
  ];

  const desktopSteps: GuideStep[] = [
    {
      step: '1',
      title: isKo ? '주소창 우측 「앱 설치」 아이콘 클릭' : 'Click "Install App" in Address Bar',
      desc: isKo
        ? 'Chrome/Edge 주소창 오른쪽의 설치 아이콘(또는 메뉴 ⋮ → 앱 설치)으로 앱을 설치하세요.'
        : 'Click the install icon in the Chrome/Edge address bar (or menu ⋮ → Install app).',
    },
    {
      step: '2',
      title: isKo ? '알림 허용 팝업에서 「허용」 선택' : 'Select "Allow" in Notification Popup',
      desc: isKo
        ? '아래 버튼을 눌러 브라우저 알림 권한을 허용하면 서버 푸시 토큰이 즉시 등록됩니다.'
        : 'Click the button below and allow notifications to register your push token.',
    },
  ];

  const steps = tab === 'ios' ? iosSteps : tab === 'android' ? androidSteps : desktopSteps;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#241c17]/60 p-3 sm:p-5"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      data-testid="pwa-push-setup-modal"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-sm border-2 border-[#9c7432] bg-[#faf7f0] font-mono text-[#241c17] shadow-[0_18px_40px_rgba(36,28,23,0.28)]"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#ded3c7] bg-[#f5eee3] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-[#9f1d20]">
              <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isKo ? 'PWA 앱 설치 & 서버 푸시 알림' : 'PWA Install & Server Push Alerts'}</span>
            </div>
            <h2 id={titleId} className="mt-0.5 break-keep text-base font-black text-[#231e19] sm:text-lg">
              {isKo ? '푸시알림설정' : 'Push Notification Settings'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="pwa-push-modal-close"
            aria-label={isKo ? '닫기' : 'Close'}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#faf7f0] text-[#241c17] transition hover:bg-[#ebe1d0]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {pwa.inAppBrowser && (
            <div
              role="note"
              data-testid="pwa-push-inapp-warning"
              className="flex items-start gap-2.5 rounded-sm border-2 border-[#9f1d20] bg-[#fdf1f0] p-3 text-xs leading-relaxed text-[#5c1618]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#9f1d20]" aria-hidden="true" />
              <div>
                <div className="font-black">
                  {isKo ? '인앱 브라우저가 감지되었습니다' : 'In-App Browser Detected'}
                </div>
                <div className="mt-0.5">
                  {isKo
                    ? '카카오톡·인스타그램·네이버 인앱 브라우저에서는 PWA 설치 및 푸시 알림이 제한될 수 있습니다. Safari 또는 Chrome으로 연 뒤 진행해 주세요.'
                    : 'PWA install and push notifications may be restricted inside in-app browsers. Please open in Safari or Chrome.'}
                </div>
              </div>
            </div>
          )}

          {/* Step 1: PWA App Install Guide */}
          <section className="space-y-2.5 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] p-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-black text-[#231e19] sm:text-sm">
                <Smartphone className="h-4 w-4 text-[#9f1d20]" aria-hidden="true" />
                <span>{isKo ? '1단계 · 홈 화면 앱(PWA) 설치 안내' : 'Step 1 · Install App to Home Screen (PWA)'}</span>
              </h3>
              {pwa.isInstalled && (
                <span
                  data-testid="pwa-push-installed-badge"
                  className="inline-flex items-center gap-1 rounded-sm border border-[#15623f] bg-[#edf8f2] px-2 py-0.5 text-[10px] font-black text-[#15623f]"
                >
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  {isKo ? '설치됨' : 'Installed'}
                </span>
              )}
            </div>

            {pwa.isInstalled ? (
              <p className="break-keep text-xs leading-relaxed text-[#365f4d]">
                {isKo
                  ? '홈 화면 앱(PWA) 모드로 실행 중입니다. 아래 2단계에서 푸시 알림을 허용하면 서버에서 즉시 푸시 알림을 보낼 수 있습니다.'
                  : 'Running in installed PWA mode. Enable push notifications in Step 2 below to receive server alerts.'}
              </p>
            ) : (
              <>
                <p className="break-keep text-[11px] leading-relaxed text-[#4a4037] sm:text-xs">
                  {isKo
                    ? '보상 메일·월드보스·이벤트 푸시 알림을 안정적으로 받으려면 먼저 홈 화면에 앱(PWA)을 설치해 주세요.'
                    : 'Install the app to your home screen first so push notifications arrive reliably even when the browser is closed.'}
                </p>

                {pwa.canNativePrompt && (
                  <button
                    type="button"
                    disabled={busy}
                    data-testid="pwa-push-install-app-btn"
                    onClick={() => void handleInstallThenPromptPush()}
                    className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-sm border border-[#9c7432] bg-[#f4d483] px-4 text-xs font-black text-[#241c17] shadow-sm transition hover:bg-[#ebd07b] disabled:opacity-60 sm:text-sm"
                  >
                    <Smartphone className="h-4 w-4 text-[#9f1d20]" aria-hidden="true" />
                    <span>
                      {isKo
                        ? '홈 화면에 앱 설치하고 알림 허용하기'
                        : 'Install App & Allow Notifications'}
                    </span>
                  </button>
                )}

                {/* OS Tabs */}
                <div className="grid grid-cols-3 gap-1 rounded-sm border border-[#cfc3b5] bg-[#e9dfc9] p-1">
                  {(
                    [
                      { id: 'ios' as const, label: 'iOS (Safari)' },
                      { id: 'android' as const, label: 'Android' },
                      { id: 'desktop' as const, label: isKo ? 'PC (Chrome)' : 'PC / Mac' },
                    ] as const
                  ).map((item) => {
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`pwa-push-tab-${item.id}`}
                        onClick={() => setTab(item.id)}
                        aria-pressed={active}
                        className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-sm px-1.5 text-[11px] font-black transition ${
                          active
                            ? 'bg-[#365f4d] text-[#faf7f0]'
                            : 'text-[#241c17] hover:bg-[#faf7f0]/80'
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

                <div className="space-y-1.5">
                  {steps.map((s) => (
                    <div
                      key={s.step}
                      className="flex items-start gap-2.5 rounded-sm border border-[#cfc3b5] bg-[#faf7f0] p-2.5"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-[#9c7432] bg-[#efe3ce] text-[11px] font-black text-[#704c24]">
                        {s.step}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-[#231e19]">{s.title}</div>
                        <p className="mt-0.5 break-keep text-[11px] leading-snug text-[#4a4037]">
                          {s.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Step 2: Notification Permission & Server Token Registration */}
          <section className="space-y-2.5 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] p-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-black text-[#231e19] sm:text-sm">
                <BellRing className="h-4 w-4 text-[#9f1d20]" aria-hidden="true" />
                <span>{isKo ? '2단계 · 알림 허용 및 구글 토큰 등록' : 'Step 2 · Allow Push & Register Token'}</span>
              </h3>
              <span
                data-testid="pwa-push-permission-badge"
                className={`rounded-sm border px-2 py-0.5 text-[10px] font-black ${
                  permission === 'granted'
                    ? 'border-[#15623f] bg-[#edf8f2] text-[#15623f]'
                    : permission === 'denied'
                      ? 'border-[#9f1d20] bg-[#fdf1f0] text-[#9f1d20]'
                      : 'border-[#231e19]/40 bg-[#e9dfc9] text-[#231e19]'
                }`}
              >
                {permission === 'granted'
                  ? isKo
                    ? '허용됨'
                    : 'GRANTED'
                  : permission === 'denied'
                    ? isKo
                      ? '차단됨'
                      : 'DENIED'
                    : permission === 'unsupported'
                      ? isKo
                        ? '미지원'
                        : 'UNSUPPORTED'
                      : isKo
                        ? '대기중'
                        : 'DEFAULT'}
              </span>
            </div>

            <p className="break-keep text-[11px] leading-relaxed text-[#4a4037] sm:text-xs">
              {isKo
                ? '설치를 마쳤거나 바로 알림을 받으려면 아래 버튼을 눌러 브라우저 알림 권한을 허용하세요. 표준 Web Push(VAPID) 토큰이 발급되어 구글 시트·서버(/admin)에 등록됩니다.'
                : 'Tap below to trigger the browser notification prompt. Your W3C Web Push (VAPID) subscription token is saved and synced for server broadcasts.'}
            </p>

            {storedToken && (
              <div
                data-testid="pwa-push-token-status"
                className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-2.5 py-2 text-[11px] text-[#3d342b]"
              >
                <div className="flex items-center gap-1.5 font-black text-[#241c17]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#365f4d]" aria-hidden="true" />
                  <span>
                    {isVapidToken
                      ? isKo
                        ? 'W3C VAPID 푸시 구독 토큰 발급됨'
                        : 'W3C VAPID Push Token Active'
                      : isKo
                        ? '기기 식별 토큰 등록됨'
                        : 'Device Push Token Saved'}
                    {isRegistered ? (isKo ? ' · 구독자 목록 등록 완료' : ' · Registered') : ''}
                  </span>
                </div>
                <div className="mt-0.5 truncate opacity-80">
                  Token: {storedToken.slice(0, 44)}...
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              data-testid="pwa-push-allow-btn"
              onClick={() => void handleEnablePush()}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-sm border border-[#7b2328] bg-[#a12f35] px-4 text-xs font-black text-[#faf7f0] shadow-sm transition hover:bg-[#8a262c] disabled:opacity-60 sm:text-sm"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span>
                {busy
                  ? isKo
                    ? '토큰 등록 중...'
                    : 'Registering...'
                  : permission === 'granted' && isRegistered
                    ? isKo
                      ? '푸시 토큰 다시 등록 / 동기화'
                      : 'Refresh Push Token Registration'
                    : isKo
                      ? '설치 완료 · 푸시 알림 허용하기'
                      : 'Allow Push Notifications'}
              </span>
            </button>

            {statusMsg && (
              <div
                role="status"
                data-testid="pwa-push-status-msg"
                className={`rounded-sm border p-2.5 text-xs font-bold leading-snug ${
                  statusMsg.tone === 'ok'
                    ? 'border-[#15623f] bg-[#edf8f2] text-[#15623f]'
                    : statusMsg.tone === 'err'
                      ? 'border-[#9f1d20] bg-[#fdf1f0] text-[#9f1d20]'
                      : 'border-[#9a7849] bg-[#f8f0dc] text-[#684b30]'
                }`}
              >
                {statusMsg.text}
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-[#ded3c7] bg-[#f5eee3] px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            data-testid="pwa-push-modal-confirm"
            className="min-h-[44px] w-full cursor-pointer rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-5 text-xs font-black text-[#241c17] transition hover:bg-[#ebe1d0] sm:w-auto sm:text-sm"
          >
            {isKo ? '닫기' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
