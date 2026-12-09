import React, { useMemo, useState } from 'react';
import { Bell, CheckCircle2, Gift, Inbox, Mail, Send, Sparkles, X } from 'lucide-react';
import {
  claimAllMailRewards,
  claimMailReward,
  getWebhookUrl,
  loadPlayerMailbox,
  loadSubscribers,
  requestPushTokenAndPermission,
  upsertSubscriber,
} from '../mailboxStore';
import type { HudSnapshot, QuestLang } from '../types';

interface ElwinMailboxModalProps {
  lang: QuestLang;
  hud: HudSnapshot;
  onClose: () => void;
  onClaimRewards: (gold: number, hpPotions: number, mpPotions: number, message: string) => void;
}

export const ElwinMailboxModal: React.FC<ElwinMailboxModalProps> = ({
  lang,
  hud,
  onClose,
  onClaimRewards,
}) => {
  const isKo = lang === 'ko';
  const [tab, setTab] = useState<'inbox' | 'notify'>('inbox');
  const [refreshTick, setRefreshTick] = useState(0);
  const [emailInput, setEmailInput] = useState('');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const mails = useMemo(() => {
    void refreshTick;
    return loadPlayerMailbox();
  }, [refreshTick]);

  const subscribers = useMemo(() => {
    void refreshTick;
    return loadSubscribers();
  }, [refreshTick]);

  const unclaimedCount = mails.filter((m) => !m.claimed).length;
  const currentSub = subscribers[0] || null;
  const hasWebhook = Boolean(getWebhookUrl());

  const handleClaimOne = (mailId: string) => {
    const res = claimMailReward(mailId);
    if (res.gold === 0 && res.hpPotions === 0 && res.mpPotions === 0) return;
    setRefreshTick((t) => t + 1);
    onClaimRewards(
      res.gold,
      res.hpPotions,
      res.mpPotions,
      isKo
        ? `보상메일 수령 완료! +${res.gold}G`
        : `Mail claimed! +${res.gold}G`,
    );
  };

  const handleClaimAll = () => {
    const res = claimAllMailRewards();
    if (res.count === 0) return;
    setRefreshTick((t) => t + 1);
    onClaimRewards(
      res.gold,
      res.hpPotions,
      res.mpPotions,
      isKo
        ? `보상메일 ${res.count}통 일괄 수령! +${res.gold}G`
        : `Claimed ${res.count} mails! +${res.gold}G`,
    );
  };

  const handleRegisterEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = emailInput.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setStatusNote(isKo ? '올바른 이메일 주소를 입력해주세요.' : 'Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    const rec = await upsertSubscriber({
      playerName: hud.activeHeroName || hud.playerName,
      email: trimmed,
      lang,
    });
    setSubmitting(false);
    setEmailInput('');
    setRefreshTick((t) => t + 1);
    setStatusNote(
      rec.sheetSynced
        ? isKo
          ? `이메일(${rec.email}) 등록 및 구글 시트 동기화 완료!`
          : `Email (${rec.email}) registered & synced to Google Sheets!`
        : isKo
          ? `이메일(${rec.email})이 등록되었습니다! (/admin에서 조회·일괄 발송 가능)`
          : `Email (${rec.email}) registered! (View & broadcast via /admin)`,
    );
  };

  const handleEnablePush = async () => {
    setSubmitting(true);
    const { token, permission } = await requestPushTokenAndPermission();
    const rec = await upsertSubscriber({
      playerName: hud.activeHeroName || hud.playerName,
      pushToken: token,
      pushPermission: permission,
      lang,
    });
    setSubmitting(false);
    setRefreshTick((t) => t + 1);
    setStatusNote(
      isKo
        ? `푸시 토큰 발급 완료 (${token.slice(0, 16)}...) · /admin 일괄 발송 대상에 등록됨`
        : `Push token saved (${token.slice(0, 16)}...) · Registered for /admin alerts`,
    );
    void rec;
  };

  return (
    <div
      data-testid="elwin-mailbox-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 font-mono text-[#fdfcfc]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col border border-sky-400/65 bg-[#090d16] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#111622] px-4 py-3">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-sky-300" />
            <div>
              <h2 className="text-sm font-black text-sky-200">
                {isKo ? '엘윈 마을 보상 메일함' : 'Elwin Village Mailbox'}
              </h2>
              <p className="text-[10px] text-slate-400">
                {isKo
                  ? `미수령 보상메일 ${unclaimedCount}통 · 구글 시트 구독 연동`
                  : `${unclaimedCount} unclaimed mails · Google Sheets opt-in`}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="mailbox-close-btn"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border-2 border-red-300/90 bg-red-600 text-white shadow-lg transition hover:bg-red-500 active:scale-95 active:bg-red-700"
          >
            <X className="h-5 w-5 stroke-[2.75]" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-white/10 bg-[#0d121d]">
          <button
            type="button"
            data-testid="mailbox-tab-inbox"
            onClick={() => setTab('inbox')}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 border-b-2 text-xs font-black ${
              tab === 'inbox'
                ? 'border-sky-400 bg-[#131b2b] text-sky-200'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Inbox className="h-4 w-4" />
            <span>{isKo ? `우편함 (${unclaimedCount})` : `Inbox (${unclaimedCount})`}</span>
          </button>
          <button
            type="button"
            data-testid="mailbox-tab-notify"
            onClick={() => setTab('notify')}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 border-b-2 text-xs font-black ${
              tab === 'notify'
                ? 'border-amber-400 bg-[#18150f] text-amber-200'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Bell className="h-4 w-4" />
            <span>{isKo ? '이메일 · 푸시 알림' : 'Email · Push Alerts'}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {tab === 'inbox' ? (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between border border-white/10 bg-[#111622] px-3 py-2">
                <span className="text-[11px] text-slate-300">
                  {isKo ? '운영자 /admin 공지 및 길드 보상' : 'Guild & /admin reward broadcasts'}
                </span>
                <button
                  type="button"
                  data-testid="mailbox-claim-all-btn"
                  disabled={unclaimedCount === 0}
                  onClick={handleClaimAll}
                  className="min-h-[38px] rounded-sm border border-amber-400/70 bg-amber-900/80 px-3 text-[11px] font-black text-amber-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isKo ? '모두 수령' : 'Claim All'}
                </button>
              </div>

              {mails.map((m) => (
                <div
                  key={m.id}
                  data-testid={`mailbox-item-${m.id}`}
                  className={`border p-3 ${
                    m.claimed
                      ? 'border-white/10 bg-[#0d111a] opacity-65'
                      : 'border-sky-400/45 bg-[#11192a]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-sm border border-white/15 bg-black/40 px-1.5 py-0.5 text-[9px] font-bold text-sky-300">
                          {isKo ? m.senderKo : m.senderEn}
                        </span>
                        {m.fromAdmin && (
                          <span className="rounded-sm border border-amber-400/50 bg-amber-950 px-1.5 py-0.5 text-[9px] font-black text-amber-300">
                            ADMIN
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 text-xs font-black text-white">
                        {isKo ? m.titleKo : m.titleEn}
                      </h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                        {isKo ? m.bodyKo : m.bodyEn}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-bold text-amber-300">
                        {m.gold > 0 && <span>+{m.gold.toLocaleString()} G</span>}
                        {m.hpPotions > 0 && <span>+{m.hpPotions} HP {isKo ? '물약' : 'Pot'}</span>}
                        {m.mpPotions > 0 && <span>+{m.mpPotions} MP {isKo ? '물약' : 'Pot'}</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`mailbox-claim-${m.id}`}
                      disabled={m.claimed}
                      onClick={() => handleClaimOne(m.id)}
                      className={`min-h-[44px] shrink-0 rounded-sm border px-3 text-[11px] font-black ${
                        m.claimed
                          ? 'border-slate-700 bg-slate-900 text-slate-500'
                          : 'border-emerald-400/80 bg-emerald-800 text-white hover:bg-emerald-700'
                      }`}
                    >
                      {m.claimed ? (
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {isKo ? '수령완료' : 'Claimed'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Gift className="h-3.5 w-3.5" />
                          {isKo ? '수령' : 'Claim'}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="border border-amber-400/40 bg-[#14120c] p-3 text-[11px] leading-relaxed text-amber-100">
                <div className="flex items-center gap-1.5 font-black text-amber-300">
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {isKo
                      ? '신규 보상메일 도착 시 이메일 · 푸시 알림 받기'
                      : 'Get Email & Push Alerts for New Reward Mails'}
                  </span>
                </div>
                <p className="mt-1 text-slate-300">
                  {isKo
                    ? '로컬 게임 세이브를 유지한 채, 허용하신 이메일과 푸시 토큰을 구글 시트 목록에 등록하여 /admin 에서 전체 보상 알림을 받을 수 있습니다.'
                    : 'While keeping 100% local game data, opted-in emails and push tokens are registered for batch /admin & Google Sheets announcements.'}
                </p>
                <div className="mt-1.5 text-[10px] text-slate-400">
                  {isKo
                    ? `구글 시트 웹훅 상태: ${hasWebhook ? '연결됨' : '미연결 (로컬 등록 후 /admin에서 웹훅 설정 가능)'}`
                    : `Google Sheet Webhook: ${hasWebhook ? 'Connected' : 'Local Queue (/admin configurable)'}`}
                </div>
              </div>

              {/* Email Opt-in Form */}
              <form
                onSubmit={handleRegisterEmail}
                className="border border-white/15 bg-[#111622] p-3"
              >
                <label className="block text-xs font-black text-sky-200">
                  {isKo ? '이메일 받기 등록' : 'Email Reward Subscription'}
                </label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="email"
                    data-testid="mailbox-email-input"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="adventurer@snshero.com"
                    className="min-h-[44px] flex-1 rounded-sm border border-white/20 bg-[#090d16] px-3 text-xs text-white outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    data-testid="mailbox-email-submit"
                    disabled={submitting}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-sky-400/75 bg-sky-800 px-4 text-xs font-black text-white hover:bg-sky-700"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{isKo ? '이메일 등록' : 'Register Email'}</span>
                  </button>
                </div>
              </form>

              {/* Push Opt-in Button */}
              <div className="border border-white/15 bg-[#111622] p-3">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <div className="text-xs font-black text-amber-200">
                      {isKo ? '브라우저 푸시 알림 허용 & 토큰 등록' : 'Browser Push Token Opt-In'}
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      {isKo
                        ? '새 보상메일 발송 시 푸시 알림 토큰을 구글 시트에 기록합니다.'
                        : 'Registers your push token so /admin broadcasts notify you.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="mailbox-push-btn"
                    disabled={submitting}
                    onClick={handleEnablePush}
                    className="flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-sm border border-amber-400/75 bg-amber-800 px-4 text-xs font-black text-white hover:bg-amber-700"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    <span>{isKo ? '푸시 알림 받기' : 'Enable Push'}</span>
                  </button>
                </div>
              </div>

              {statusNote && (
                <div
                  data-testid="mailbox-status-note"
                  className="border border-emerald-400/60 bg-emerald-950/70 px-3 py-2 text-[11px] font-bold text-emerald-200"
                >
                  {statusNote}
                </div>
              )}

              {currentSub && (
                <div className="border border-white/10 bg-[#0d121d] p-3 text-[10px] text-slate-300">
                  <div className="font-black text-slate-200">
                    {isKo ? '현재 등록된 알림 정보' : 'Registered Alert Profile'}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    <div>Email: {currentSub.email || '-'}</div>
                    <div>Push Token: {currentSub.pushToken || '-'}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
