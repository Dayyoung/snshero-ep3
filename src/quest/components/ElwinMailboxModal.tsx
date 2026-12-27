import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Bell, CheckCircle2, Gift, Inbox, Mail, Send, Sparkles } from 'lucide-react';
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
import {
  QuestOverlayClose,
  QuestOverlayPanel,
  overlayFocus,
  overlayPrimary,
  overlaySecondary,
  overlaySection,
  overlaySelected,
} from './QuestOverlayPanel';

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
  const titleId = useId();
  const emailInputId = useId();
  const [tab, setTab] = useState<'inbox' | 'notify'>('inbox');
  const [refreshTick, setRefreshTick] = useState(0);
  const [emailInput, setEmailInput] = useState('');
  const [statusNote, setStatusNote] = useState<{ ko: string; en: string; tone: 'ok' | 'err' } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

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
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setStatusNote({
        ko: '올바른 이메일 주소를 입력해주세요.',
        en: 'Please enter a valid email address.',
        tone: 'err',
      });
      return;
    }
    setSubmitting(true);
    try {
      const rec = await upsertSubscriber({
        playerName: hud.activeHeroName || hud.playerName,
        email: trimmed,
        lang,
      });
      if (!mountedRef.current) return;
      setEmailInput('');
      setRefreshTick((t) => t + 1);
      setStatusNote(
        rec.sheetSynced
          ? {
              ko: `이메일(${rec.email}) 등록 및 구글 시트 동기화 완료!`,
              en: `Email (${rec.email}) registered & synced to Google Sheets!`,
              tone: 'ok',
            }
          : {
              ko: `이메일(${rec.email})이 엘윈 길드 보상 알림에 등록되었습니다!`,
              en: `Email (${rec.email}) subscribed to Elwin Guild reward alerts!`,
              tone: 'ok',
            },
      );
    } catch {
      if (!mountedRef.current) return;
      setStatusNote({
        ko: '이메일 등록 중 오류가 발생했습니다. 다시 시도해주세요.',
        en: 'Failed to register email. Please try again.',
        tone: 'err',
      });
    } finally {
      if (mountedRef.current) setSubmitting(false);
    }
  };

  const handleEnablePush = async () => {
    setSubmitting(true);
    try {
      const { token, permission } = await requestPushTokenAndPermission();
      await upsertSubscriber({
        playerName: hud.activeHeroName || hud.playerName,
        pushToken: token,
        pushPermission: permission,
        lang,
      });
      if (!mountedRef.current) return;
      setRefreshTick((t) => t + 1);
      setStatusNote({
        ko: '브라우저 푸시 알림이 활성화되었습니다! 신규 길드 보상 도착 시 즉시 안내해 드립니다.',
        en: 'Browser push alerts enabled! You will be notified when new guild rewards arrive.',
        tone: 'ok',
      });
    } catch {
      if (!mountedRef.current) return;
      setStatusNote({
        ko: '푸시 알림 등록 중 오류가 발생했습니다. 다시 시도해주세요.',
        en: 'Failed to enable push alerts. Please try again.',
        tone: 'err',
      });
    } finally {
      if (mountedRef.current) setSubmitting(false);
    }
  };

  return (
    <div
      data-testid="elwin-mailbox-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241c17]/55 p-3 font-mono sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <QuestOverlayPanel
        labelledBy={titleId}
        onDismiss={onClose}
        className="flex max-h-[90dvh] max-w-lg flex-col"
      >
        <QuestOverlayClose
          testId="mailbox-close-btn"
          onClick={onClose}
          label={isKo ? '닫기' : 'Close'}
        />
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#ded3c7] px-4 py-3 pr-14 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <Mail className="h-5 w-5 shrink-0 text-[#704c24]" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id={titleId} className="text-sm leading-snug font-extrabold text-[#241c17] sm:text-base">
                {isKo ? '엘윈 마을 보상 메일함' : 'Elwin Village Mailbox'}
              </h2>
              <p className="text-[11px] tabular-nums text-[#574b42]">
                {isKo
                  ? `미수령 보상메일 ${unclaimedCount}통 · 엘윈 길드 우편함`
                  : `${unclaimedCount} unclaimed mails · Elwin Guild Inbox`}
              </p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label={isKo ? '우편함 메뉴' : 'Mailbox tabs'}
          className="grid grid-cols-2 gap-1.5 border-b border-[#ded3c7] bg-[#f5eee3] p-2"
        >
          <button
            type="button"
            role="tab"
            data-testid="mailbox-tab-inbox"
            aria-selected={tab === 'inbox'}
            onClick={() => setTab('inbox')}
            className={`${tab === 'inbox' ? overlaySelected : overlaySecondary} flex items-center justify-center gap-1.5`}
          >
            <Inbox className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">{isKo ? `우편함 (${unclaimedCount})` : `Inbox (${unclaimedCount})`}</span>
          </button>
          <button
            type="button"
            role="tab"
            data-testid="mailbox-tab-notify"
            aria-selected={tab === 'notify'}
            onClick={() => setTab('notify')}
            className={`${tab === 'notify' ? overlaySelected : overlaySecondary} flex items-center justify-center gap-1.5`}
          >
            <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isKo ? '이메일 · 푸시 알림' : 'Email · Push Alerts'}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
          {tab === 'inbox' ? (
            <div className="flex flex-col gap-2.5">
              <div className={`${overlaySection} flex items-center justify-between gap-2.5 px-3 py-2`}>
                <span className="min-w-0 flex-1 text-[11px] font-bold leading-snug text-[#574b42]">
                  {isKo ? '엘윈 길드 공지 및 모험가 보상' : 'Elwin Guild Notices & Adventurer Rewards'}
                </span>
                <button
                  type="button"
                  data-testid="mailbox-claim-all-btn"
                  disabled={unclaimedCount === 0}
                  onClick={handleClaimAll}
                  className={`${overlayPrimary} shrink-0 whitespace-nowrap`}
                >
                  {isKo ? '모두 수령' : 'Claim All'}
                </button>
              </div>

              {mails.length === 0 ? (
                <div className={`${overlaySection} px-3 py-6 text-center text-xs font-bold text-[#574b42]`}>
                  {isKo ? '현재 받은 보상메일이 없습니다.' : 'No reward mails in your inbox yet.'}
                </div>
              ) : mails.map((m) => (
                <div
                  key={m.id}
                  data-testid={`mailbox-item-${m.id}`}
                  className={`border p-3 ${
                    m.claimed
                      ? 'border-[#ded3c7] bg-[#f5eee3]/70 opacity-75'
                      : 'border-[#95877a] bg-[#faf7f0]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-1.5 py-0.5 text-[10px] font-bold text-[#704c24]">
                          {isKo ? m.senderKo : m.senderEn}
                        </span>
                        {m.fromAdmin && (
                          <span className="rounded-sm border border-[#a12f35] bg-[#f8ebe7] px-1.5 py-0.5 text-[10px] font-bold text-[#852229]">
                            ADMIN
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 text-xs font-extrabold text-[#241c17]">
                        {isKo ? m.titleKo : m.titleEn}
                      </h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#574b42]">
                        {isKo ? m.bodyKo : m.bodyEn}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-bold text-[#704c24] tabular-nums">
                        {m.gold > 0 && <span>+{m.gold.toLocaleString()}G</span>}
                        {m.hpPotions > 0 && <span>+{m.hpPotions} HP {isKo ? '물약' : 'Pot'}</span>}
                        {m.mpPotions > 0 && <span>+{m.mpPotions} MP {isKo ? '물약' : 'Pot'}</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`mailbox-claim-${m.id}`}
                      disabled={m.claimed}
                      onClick={() => handleClaimOne(m.id)}
                      className={
                        m.claimed
                          ? `${overlaySecondary} shrink-0`
                          : `min-h-11 min-w-11 shrink-0 rounded-sm border border-[#365f4d] bg-[#365f4d] px-3 text-xs font-bold text-[#faf7f0] hover:bg-[#284b3c] ${overlayFocus}`
                      }
                    >
                      {m.claimed ? (
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {isKo ? '수령완료' : 'Claimed'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Gift className="h-3.5 w-3.5" aria-hidden="true" />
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
              <div className={`${overlaySection} p-3 text-[11px] leading-relaxed text-[#241c17]`}>
                <div className="flex items-center gap-1.5 font-extrabold text-[#704c24]">
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isKo
                      ? '신규 보상메일 도착 시 이메일 · 푸시 알림 받기'
                      : 'Get Email & Push Alerts for New Reward Mails'}
                  </span>
                </div>
                <p className="mt-1 text-[#574b42]">
                  {isKo
                    ? '로컬 세이브 데이터를 안전하게 유지하면서 신규 시즌 이벤트와 길드 보상 메일 소식을 이메일·푸시 알림으로 받아보실 수 있습니다.'
                    : 'Keep your 100% local save intact while receiving email and push alerts whenever new seasonal events or guild reward chests arrive.'}
                </p>
                <div className="mt-1.5 text-[10px] font-bold text-[#574b42]">
                  {isKo
                    ? `알림 채널 상태: ${hasWebhook ? '실시간 연동 완료' : '기기 알림 준비 완료'}`
                    : `Alert Channel Status: ${hasWebhook ? 'Live Sync Active' : 'Device Alerts Ready'}`}
                </div>
              </div>

              {/* Email Opt-in Form */}
              <form
                onSubmit={handleRegisterEmail}
                className={`${overlaySection} p-3`}
              >
                <label htmlFor={emailInputId} className="block text-xs font-extrabold text-[#241c17]">
                  {isKo ? '이메일 받기 등록' : 'Email Reward Subscription'}
                </label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    id={emailInputId}
                    type="email"
                    data-testid="mailbox-email-input"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing || e.key === 'Escape') return;
                      e.stopPropagation();
                    }}
                    placeholder="adventurer@snshero.com"
                    className={`min-h-11 flex-1 rounded-sm border border-[#95877a] bg-[#faf7f0] px-3 text-base text-[#241c17] placeholder:text-[#574b42] sm:text-xs ${overlayFocus}`}
                  />
                  <button
                    type="submit"
                    data-testid="mailbox-email-submit"
                    disabled={submitting}
                    className={`${overlayPrimary} flex items-center justify-center gap-1.5 px-4`}
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isKo ? '이메일 등록' : 'Register Email'}</span>
                  </button>
                </div>
              </form>

              {/* Push Opt-in Button */}
              <div className={`${overlaySection} p-3`}>
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <div className="text-xs font-extrabold text-[#241c17]">
                      {isKo ? '브라우저 푸시 알림' : 'Browser Push Alerts'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#574b42]">
                      {isKo
                        ? '신규 보상메일과 시즌 이벤트가 도착하면 브라우저 푸시로 바로 알려드립니다.'
                        : 'Receive instant browser alerts when new guild rewards or events arrive.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="mailbox-push-btn"
                    disabled={submitting}
                    onClick={handleEnablePush}
                    className={`${overlaySecondary} flex shrink-0 items-center justify-center gap-1.5 px-4`}
                  >
                    <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isKo ? '푸시 알림 받기' : 'Enable Push'}</span>
                  </button>
                </div>
              </div>

              {statusNote && (
                <div
                  data-testid="mailbox-status-note"
                  role={statusNote.tone === 'err' ? 'alert' : 'status'}
                  aria-live={statusNote.tone === 'err' ? 'assertive' : 'polite'}
                  className={`border px-3 py-2 text-[11px] font-bold ${
                    statusNote.tone === 'err'
                      ? 'border-[#d7a9a6] bg-[#f8ebe7] text-[#852229]'
                      : 'border-[#365f4d] bg-[#eaf3ee] text-[#286044]'
                  }`}
                >
                  {isKo ? statusNote.ko : statusNote.en}
                </div>
              )}

              {currentSub && (
                <div className="border border-[#cfc3b5] bg-[#faf7f0] p-3 text-[11px] text-[#574b42]">
                  <div className="font-extrabold text-[#241c17]">
                    {isKo ? '현재 등록된 알림 정보' : 'Registered Alert Profile'}
                  </div>
                  <div className="mt-1 space-y-0.5 break-all">
                    <div>Email: {currentSub.email || '-'}</div>
                    <div>Push Token: {currentSub.pushToken || '-'}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </QuestOverlayPanel>
    </div>
  );
};
