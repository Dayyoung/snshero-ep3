import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  Code2,
  Copy,
  Download,
  Globe,
  Mail,
  RefreshCw,
  Search,
  Send,
  Shield,
} from 'lucide-react';
import {
  APPS_SCRIPT_TEMPLATE,
  dispatchAdminBroadcast,
  getWebhookUrl,
  isRealVapidSubscriptionToken,
  loadBroadcasts,
  loadSubscribers,
  setWebhookUrl,
  syncSubscribersFromWebhook,
} from '../quest/mailboxStore';

export const AdminApp: React.FC = () => {
  const [lang, setLang] = useState<'ko' | 'en'>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('lang=en')) return 'en';
    return 'ko';
  });
  const isKo = lang === 'ko';

  const [refreshTick, setRefreshTick] = useState(0);
  const [webhookInput, setWebhookInput] = useState(() => getWebhookUrl());
  const [showScript, setShowScript] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Broadcast form
  const [titleKo, setTitleKo] = useState('SNSHero 특별 모험 지원금 안내');
  const [titleEn, setTitleEn] = useState('SNSHero Special Reward Mail');
  const [bodyKo, setBodyKo] = useState('엘윈 마을 메일함에서 감사 보상 골드를 수령하세요!');
  const [bodyEn, setBodyEn] = useState('Claim your bonus Gold from Elwin Village Mailbox!');
  const [rewardGold, setRewardGold] = useState('250');
  const [inGameMail, setInGameMail] = useState(true);
  const [googleSheetEmail, setGoogleSheetEmail] = useState(true);
  const [pushAlert, setPushAlert] = useState(true);
  const [adminStatus, setAdminStatus] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const subscribers = useMemo(() => {
    void refreshTick;
    return loadSubscribers();
  }, [refreshTick]);

  const vapidDeviceCount = useMemo(
    () => subscribers.filter((s) => isRealVapidSubscriptionToken(s.pushToken)).length,
    [subscribers],
  );

  const broadcasts = useMemo(() => {
    void refreshTick;
    return loadBroadcasts();
  }, [refreshTick]);

  const filteredSubs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return subscribers;
    return subscribers.filter(
      (s) =>
        s.playerName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.pushToken.toLowerCase().includes(q),
    );
  }, [subscribers, searchTerm]);

  const handleSaveWebhook = () => {
    setWebhookUrl(webhookInput);
    setAdminStatus(
      webhookInput.trim()
        ? isKo
          ? '구글 시트 Apps Script 웹훅 URL이 저장되었습니다.'
          : 'Google Sheet Apps Script webhook URL saved.'
        : isKo
          ? '웹훅 URL이 초기화되었습니다.'
          : 'Webhook URL cleared.',
    );
  };

  const handleSyncSheet = async () => {
    setSending(true);
    const res = await syncSubscribersFromWebhook();
    setSending(false);
    setRefreshTick((t) => t + 1);
    setAdminStatus(
      res.ok
        ? isKo
          ? `구글 시트 동기화 완료! 신규 ${res.imported}건 반영`
          : `Synced from Google Sheet! (${res.imported} new)`
        : isKo
          ? '웹훅 URL이 미설정이거나 응답 형식이 JSON이 아닙니다. (로컬 데이터 유지)'
          : 'Webhook not set or unreachable (local records intact).',
    );
  };

  const handleExportCsv = () => {
    const header = 'ID,PlayerName,Email,PushToken,Permission,Lang,UpdatedAt\n';
    const rows = subscribers
      .map((s) =>
        [
          s.id,
          s.playerName,
          s.email,
          s.pushToken,
          s.pushPermission,
          s.lang,
          new Date(s.updatedAt).toISOString(),
        ]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(','),
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `snshero_subscribers_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBroadcastSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    const goldNum = Math.max(0, Math.floor(Number(rewardGold) || 0));
    const res = await dispatchAdminBroadcast({
      titleKo,
      titleEn,
      bodyKo,
      bodyEn,
      gold: goldNum,
      channels: { inGameMail, googleSheetEmail, pushAlert },
    });
    setSending(false);
    setRefreshTick((t) => t + 1);
    const pushSummaryKo = res.serverPushResult.attempted
      ? res.serverPushResult.error
        ? `서버 푸시 미연결(로컬 push:server 대기)`
        : `VAPID 서버 푸시 ${res.serverPushResult.sent}/${res.serverPushResult.vapidDevices}대 성공`
      : `VAPID 기기 ${res.serverPushResult.vapidDevices}대`;
    setAdminStatus(
      isKo
        ? `전체 발송 완료! 대상 ${res.record.recipientCount}명 · 인게임 메일함 ${inGameMail ? '전송됨' : '미포함'} · 구글 시트 ${res.sheetDispatched ? '트리거됨' : '로컬 큐 저장'} · ${pushSummaryKo}`
        : `Broadcast sent! ${res.record.recipientCount} subscribers · Mail=${inGameMail} · Sheet=${res.sheetDispatched} · ServerPush=${res.serverPushResult.sent}/${res.serverPushResult.vapidDevices}`,
    );
  };

  return (
    <div data-testid="snshero-admin-app" className="min-h-screen bg-[#090d16] p-3 font-mono text-[#fdfcfc] sm:p-6">
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border border-white/15 bg-[#111622] px-4 py-3">
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 text-amber-300" />
            <div>
              <h1 className="text-base font-black text-amber-200 sm:text-lg">
                SNSHero Admin Console (/admin)
              </h1>
              <p className="text-[11px] text-slate-400">
                {isKo
                  ? '구글 시트 연동 이메일 · 푸시 토큰 구독자 조회 및 전체 보상메세지 발송'
                  : 'Google Sheets Email & Push Token Registry + Broadcast Console'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'ko' ? 'en' : 'ko'))}
              className="flex min-h-[44px] items-center gap-1.5 rounded-sm border border-white/15 bg-[#090d16] px-3 text-xs font-black text-slate-200"
            >
              <Globe className="h-4 w-4" />
              <span>{lang.toUpperCase()}</span>
            </button>
            <a
              href="/game"
              className="flex min-h-[44px] items-center gap-1.5 rounded-sm border border-sky-400/65 bg-sky-900/70 px-3 text-xs font-black text-sky-100 hover:bg-sky-800"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{isKo ? '/game 게임으로' : 'Back to /game'}</span>
            </a>
          </div>
        </header>

        {adminStatus && (
          <div
            data-testid="admin-status-banner"
            className="border border-emerald-400/65 bg-emerald-950/75 px-4 py-2.5 text-xs font-bold text-emerald-200"
          >
            {adminStatus}
          </div>
        )}

        {/* Google Sheet Webhook Config */}
        <section className="border border-white/15 bg-[#111622] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black text-sky-200">
              {isKo ? '1. 구글 시트(Apps Script) 웹훅 연동' : '1. Google Sheet Apps Script Sync'}
            </h2>
            <button
              type="button"
              onClick={() => setShowScript((s) => !s)}
              className="flex min-h-[38px] items-center gap-1.5 rounded-sm border border-white/15 bg-[#090d16] px-3 text-[11px] font-bold text-slate-300"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>{isKo ? 'Code.gs 템플릿 보기' : 'View Code.gs Template'}</span>
            </button>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="url"
              value={webhookInput}
              onChange={(e) => setWebhookInput(e.target.value)}
              placeholder="https://script.google.com/macros/s/YOUR_DEPLOY_ID/exec"
              className="min-h-[44px] flex-1 rounded-sm border border-white/20 bg-[#090d16] px-3 text-xs text-white outline-none focus:border-sky-400"
            />
            <button
              type="button"
              onClick={handleSaveWebhook}
              className="min-h-[44px] rounded-sm border border-sky-400/75 bg-sky-800 px-4 text-xs font-black text-white hover:bg-sky-700"
            >
              {isKo ? 'URL 저장' : 'Save URL'}
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={handleSyncSheet}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-white/20 bg-[#1a2234] px-4 text-xs font-black text-slate-200 hover:bg-slate-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{isKo ? '시트 동기화' : 'Sync Sheet'}</span>
            </button>
          </div>

          {showScript && (
            <div className="mt-3 border border-white/10 bg-[#090d16] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] text-amber-300">
                  Google Sheet → Extensions → Apps Script
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(APPS_SCRIPT_TEMPLATE);
                    setCopiedScript(true);
                    setTimeout(() => setCopiedScript(false), 1800);
                  }}
                  className="flex min-h-[34px] items-center gap-1 rounded-sm border border-white/20 bg-[#111622] px-2.5 text-[11px] font-bold text-slate-200"
                >
                  {copiedScript ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedScript ? (isKo ? '복사됨' : 'Copied') : isKo ? '코드 복사' : 'Copy Code'}</span>
                </button>
              </div>
              <pre className="max-h-56 overflow-auto text-[10px] leading-relaxed text-slate-300">
                {APPS_SCRIPT_TEMPLATE}
              </pre>
            </div>
          )}
        </section>

        {/* Subscribers Table */}
        <section className="border border-white/15 bg-[#111622] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Mail className="h-4 w-4 text-amber-300" />
              <h2 className="text-sm font-black text-amber-200">
                {isKo
                  ? `2. 등록된 사용자 이메일 · 푸시 토큰 (${subscribers.length}명)`
                  : `2. Registered Emails & Push Tokens (${subscribers.length})`}
              </h2>
              <span
                data-testid="admin-vapid-device-count"
                className="rounded-sm border border-emerald-400/50 bg-emerald-950/70 px-2 py-0.5 text-[10px] font-black text-emerald-200"
              >
                {isKo ? `실제 VAPID 기기 ${vapidDeviceCount}대` : `VAPID Devices: ${vapidDeviceCount}`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={isKo ? '이메일/닉네임/토큰 검색' : 'Search email/name/token'}
                  className="min-h-[40px] rounded-sm border border-white/20 bg-[#090d16] pl-8 pr-3 text-xs text-white outline-none focus:border-amber-400"
                />
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                className="flex min-h-[40px] items-center gap-1.5 rounded-sm border border-emerald-400/60 bg-emerald-900/70 px-3 text-xs font-black text-emerald-100"
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto border border-white/10">
            <table data-testid="admin-subscribers-table" className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/15 bg-[#090d16] text-[11px] text-slate-400">
                  <th className="px-3 py-2">{isKo ? '모험가' : 'Hero'}</th>
                  <th className="px-3 py-2">{isKo ? '이메일' : 'Email'}</th>
                  <th className="px-3 py-2">{isKo ? '푸시 토큰' : 'Push Token'}</th>
                  <th className="px-3 py-2">{isKo ? '알림 권한' : 'Permission'}</th>
                  <th className="px-3 py-2">{isKo ? '등록일' : 'Updated'}</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                      {isKo
                        ? '아직 등록된 구독자가 없습니다. /game 마을 메일함에서 이메일·푸시 알림을 허용하면 여기에 표시됩니다.'
                        : 'No subscribers yet. Opt in from Elwin Village Mailbox in /game.'}
                    </td>
                  </tr>
                ) : (
                  filteredSubs.map((sub) => (
                    <tr key={sub.id} className="border-b border-white/10 hover:bg-white/5">
                      <td className="px-3 py-2 font-bold text-white">{sub.playerName}</td>
                      <td className="px-3 py-2 text-sky-300">{sub.email || '-'}</td>
                      <td className="max-w-[260px] px-3 py-2 text-[11px] text-amber-200">
                        {sub.pushToken ? (
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`shrink-0 rounded-sm px-1.5 py-0.5 text-[9px] font-black ${
                                isRealVapidSubscriptionToken(sub.pushToken)
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-slate-700 text-slate-200'
                              }`}
                            >
                              {isRealVapidSubscriptionToken(sub.pushToken) ? 'VAPID' : 'LEGACY'}
                            </span>
                            <span className="truncate">{sub.pushToken}</span>
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-3 py-2 text-[11px] text-emerald-300">{sub.pushPermission}</td>
                      <td className="px-3 py-2 text-[11px] text-slate-400">
                        {new Date(sub.updatedAt).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Broadcast Form */}
        <section className="border border-white/15 bg-[#111622] p-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-pink-300" />
            <h2 className="text-sm font-black text-pink-200">
              {isKo ? '3. 전체 메세지 · 보상메일 일괄 발송' : '3. Broadcast Reward Mail & Push to All'}
            </h2>
          </div>

          <form
            data-testid="admin-broadcast-form"
            onSubmit={handleBroadcastSubmit}
            className="mt-3 flex flex-col gap-3"
          >
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">
                  {isKo ? '제목 (한국어)' : 'Title (KO)'}
                </label>
                <input
                  type="text"
                  data-testid="admin-broadcast-title-ko"
                  value={titleKo}
                  onChange={(e) => setTitleKo(e.target.value)}
                  className="min-h-[44px] w-full rounded-sm border border-white/20 bg-[#090d16] px-3 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">
                  {isKo ? '제목 (English)' : 'Title (EN)'}
                </label>
                <input
                  type="text"
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  className="min-h-[44px] w-full rounded-sm border border-white/20 bg-[#090d16] px-3 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">
                  {isKo ? '본문 (한국어)' : 'Body (KO)'}
                </label>
                <textarea
                  rows={2}
                  value={bodyKo}
                  onChange={(e) => setBodyKo(e.target.value)}
                  className="w-full rounded-sm border border-white/20 bg-[#090d16] p-2.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">
                  {isKo ? '본문 (English)' : 'Body (EN)'}
                </label>
                <textarea
                  rows={2}
                  value={bodyEn}
                  onChange={(e) => setBodyEn(e.target.value)}
                  className="w-full rounded-sm border border-white/20 bg-[#090d16] p-2.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div>
                <label className="mb-1 block text-[11px] text-amber-300">
                  {isKo ? '동봉 골드 (G)' : 'Attached Gold (G)'}
                </label>
                <input
                  type="number"
                  min={0}
                  data-testid="admin-broadcast-gold"
                  value={rewardGold}
                  onChange={(e) => setRewardGold(e.target.value)}
                  className="min-h-[44px] w-36 rounded-sm border border-amber-400/50 bg-[#090d16] px-3 text-xs font-bold text-amber-200"
                />
              </div>
              <label className="flex min-h-[44px] items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={inGameMail}
                  onChange={(e) => setInGameMail(e.target.checked)}
                />
                <span>{isKo ? '인게임 메일함 지급' : 'In-Game Mailbox'}</span>
              </label>
              <label className="flex min-h-[44px] items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={googleSheetEmail}
                  onChange={(e) => setGoogleSheetEmail(e.target.checked)}
                />
                <span>{isKo ? '구글 시트 이메일 일괄 발송' : 'Google Sheet Email'}</span>
              </label>
              <label className="flex min-h-[44px] items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={pushAlert}
                  onChange={(e) => setPushAlert(e.target.checked)}
                />
                <span>{isKo ? '브라우저 푸시 알림' : 'Push Notification'}</span>
              </label>
            </div>

            <button
              type="submit"
              data-testid="admin-broadcast-submit"
              disabled={sending}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-sm border border-pink-400 bg-pink-800 px-4 text-xs font-black text-white hover:bg-pink-700"
            >
              <Send className="h-4 w-4" />
              <span>
                {isKo
                  ? `전체 사용자(${subscribers.length}명)에게 보상메일·알림 발송`
                  : `Send Broadcast to All (${subscribers.length})`}
              </span>
            </button>
          </form>

          <div className="mt-3 rounded-sm border border-white/10 bg-[#090d16] p-3 text-[11px] text-slate-300">
            <div className="font-black text-sky-300">
              {isKo ? '서버 토큰 푸시 발송 CLI / 로컬 디스패처' : 'Server Token Push CLI & Local Dispatcher'}
            </div>
            <div className="mt-1 space-y-1 text-[10px] text-slate-400">
              <div><code>npm run push:server</code> — {isKo ? '포트 3001 로컬 Web Push 디스패처 기동' : 'Start port 3001 local Web Push dispatcher'}</div>
              <div><code>npm run push:broadcast -- --title &quot;제목&quot; --body &quot;본문&quot;</code> — {isKo ? '구글 시트 VAPID 구독자 일괄 발송' : 'Broadcast to Google Sheet VAPID tokens'}</div>
            </div>
          </div>

          {broadcasts.length > 0 && (
            <div className="mt-4 border-t border-white/10 pt-3">
              <div className="mb-2 text-[11px] font-black text-slate-300">
                {isKo ? '최근 발송 이력' : 'Broadcast History'}
              </div>
              <div className="flex flex-col gap-1.5">
                {broadcasts.slice(0, 6).map((bc) => (
                  <div
                    key={bc.id}
                    className="flex flex-wrap items-center justify-between gap-2 border border-white/10 bg-[#090d16] px-3 py-2 text-[11px]"
                  >
                    <div>
                      <span className="font-black text-amber-200">{isKo ? bc.titleKo : bc.titleEn}</span>
                      <span className="ml-2 text-emerald-300">+{bc.gold}G</span>
                    </div>
                    <span className="text-slate-400">
                      {new Date(bc.sentAt).toLocaleString()} ({bc.recipientCount}명)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
