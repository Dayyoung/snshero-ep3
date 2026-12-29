import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Navigation, Share2, Swords, Users } from 'lucide-react';
import { shareCoopInvite } from '../shareBridge';
import type { IncomingPkChallenge, OnlinePeerSummary, QuestLang } from '../types';
import {
  QuestOverlayClose,
  QuestOverlayPanel,
  overlayPrimary,
  overlaySecondary,
  overlaySection,
} from './QuestOverlayPanel';

export interface OnlinePlayersModalProps {
  lang: QuestLang;
  coopCount: number;
  peers: OnlinePeerSummary[];
  heroName?: string;
  currentStage?: number;
  onMoveToPeer: (peerId: string) => void;
  onChallengePeer: (peerId: string) => void;
  onClose: () => void;
}

export const OnlinePlayersModal: React.FC<OnlinePlayersModalProps> = ({
  lang,
  coopCount,
  peers,
  heroName,
  currentStage = 1,
  onMoveToPeer,
  onChallengePeer,
  onClose,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const [inviteStatus, setInviteStatus] = useState<'idle' | 'shared' | 'copied'>('idle');
  const inviteTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (inviteTimerRef.current) window.clearTimeout(inviteTimerRef.current);
    };
  }, []);

  const handleInviteFriend = async () => {
    const status = await shareCoopInvite({
      heroName: heroName || (isKo ? '카단' : 'Kadan'),
      episode: currentStage,
      lang,
    });
    if (status === 'shared' || status === 'copied') {
      setInviteStatus(status);
      if (inviteTimerRef.current) window.clearTimeout(inviteTimerRef.current);
      inviteTimerRef.current = window.setTimeout(() => setInviteStatus('idle'), 2500);
    }
  };

  return (
    <div
      data-testid="quest-online-list-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241c17]/55 p-3 font-mono sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <QuestOverlayPanel
        labelledBy={titleId}
        onDismiss={onClose}
        className="flex max-h-[84dvh] max-w-md flex-col"
      >
        <QuestOverlayClose
          testId="quest-online-modal-close"
          onClick={onClose}
          label={isKo ? '닫기' : 'Close'}
        />
        <div className="flex min-h-[60px] items-center justify-between border-b border-[#ded3c7] px-4 py-3.5 pr-16">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#8c6b22]" aria-hidden="true" />
            <h2 id={titleId} className="text-base font-extrabold text-[#241c17] tabular-nums">
              {isKo ? `실시간 접속 모험가 (${coopCount}명)` : `Online Adventurers (${coopCount})`}
            </h2>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto overscroll-contain p-4 text-[#231f1a]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold leading-relaxed text-[#574b42]">
              {isKo
                ? '이동 버튼을 누르면 해당 모험가 위치로 즉시 이동하고, 전투(빨강) 버튼을 누르면 수동 PvP 결투를 신청합니다.'
                : 'Tap Move to travel to the adventurer, or Battle (Red) to send a manual PvP duel request.'}
            </p>
            <button
              type="button"
              data-testid="quest-online-invite-btn"
              onClick={handleInviteFriend}
              aria-label={isKo ? '실시간 협동 친구 초대 링크 공유' : 'Share live co-op friend invite link'}
              className={`${overlaySecondary} inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 text-xs font-bold`}
            >
              {inviteStatus === 'idle' ? (
                <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Check className="h-3.5 w-3.5 shrink-0 text-[#365f4d]" aria-hidden="true" />
              )}
              <span>
                {inviteStatus === 'copied'
                  ? isKo
                    ? '복사됨'
                    : 'Copied'
                  : inviteStatus === 'shared'
                    ? isKo
                      ? '공유됨'
                      : 'Shared'
                    : isKo
                      ? '친구 초대'
                      : 'Invite'}
              </span>
            </button>
          </div>

          {peers.length === 0 ? (
            <div className={`${overlaySection} rounded-sm px-3 py-6 text-center text-xs font-bold text-[#5c5140]`}>
              {isKo
                ? '현재 통합 월드에 접속 중인 다른 모험가가 없습니다.'
                : 'No other adventurers online in the unified world right now.'}
            </div>
          ) : (
            <div className="space-y-2">
              {peers.map((peer) => (
                <div
                  key={peer.peerId}
                  data-testid={`quest-online-peer-row-${peer.peerId}`}
                  className={`${overlaySection} flex items-center justify-between gap-2 rounded-sm px-2.5 py-2 sm:px-3`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-black text-[#1f1912] sm:text-sm">
                      {peer.name}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-bold text-[#5c5140] tabular-nums">
                      <span className="shrink-0 whitespace-nowrap rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-1 text-[10px] font-black text-[#704c24]">
                        EP {peer.stageId}
                      </span>
                      <span className="whitespace-nowrap">
                        HP {peer.hp}/{peer.maxHp}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      data-testid={`quest-peer-move-${peer.peerId}`}
                      aria-label={isKo ? `${peer.name} 위치로 이동` : `Move to ${peer.name}`}
                      onClick={() => onMoveToPeer(peer.peerId)}
                      className="flex min-h-[44px] min-w-[54px] items-center justify-center gap-1 rounded-sm border border-[#286044] bg-[#286044] px-2 text-xs font-black text-[#faf7f0] hover:bg-[#1f4d36] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a7849] sm:min-w-[60px] sm:px-2.5"
                    >
                      <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isKo ? '이동' : 'Move'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`quest-peer-pk-${peer.peerId}`}
                      aria-label={isKo ? `${peer.name}에게 결투 신청` : `Challenge ${peer.name} to PvP`}
                      onClick={() => onChallengePeer(peer.peerId)}
                      className="flex min-h-[44px] min-w-[54px] items-center justify-center gap-1 rounded-sm border border-[#a12f35] bg-[#a12f35] px-2 text-xs font-black text-[#faf7f0] hover:bg-[#852229] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a7849] sm:min-w-[60px] sm:px-2.5"
                    >
                      <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isKo ? '전투' : 'Battle'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </QuestOverlayPanel>
    </div>
  );
};

export interface PkChallengeModalProps {
  lang: QuestLang;
  challenge: IncomingPkChallenge;
  onAccept: () => void;
  onDecline: () => void;
}

export const PkChallengeModal: React.FC<PkChallengeModalProps> = ({
  lang,
  challenge,
  onAccept,
  onDecline,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const [remainingMs, setRemainingMs] = useState(() =>
    Math.max(0, challenge.expiresAt - Date.now()),
  );
  const [totalDurationMs, setTotalDurationMs] = useState(() =>
    Math.max(3000, challenge.expiresAt - Date.now()),
  );

  useEffect(() => {
    const initial = Math.max(0, challenge.expiresAt - Date.now());
    setRemainingMs(initial);
    setTotalDurationMs(Math.max(3000, initial));
    if (initial <= 0) return;
    const id = window.setInterval(() => {
      const next = Math.max(0, challenge.expiresAt - Date.now());
      setRemainingMs(next);
      if (next <= 0) {
        window.clearInterval(id);
      }
    }, 80);
    return () => window.clearInterval(id);
  }, [challenge.duelId, challenge.expiresAt]);

  const pct = Math.max(0, Math.min(100, (remainingMs / totalDurationMs) * 100));
  const isExpired = remainingMs <= 0;

  return (
    <div
      data-testid="quest-pk-challenge-modal"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#241c17]/55 p-3 font-mono sm:p-5"
    >
      <QuestOverlayPanel
        labelledBy={titleId}
        onDismiss={onDecline}
        className="max-w-sm p-5 text-center"
      >
        <QuestOverlayClose
          testId="quest-pk-challenge-close"
          onClick={onDecline}
          label={isKo ? '닫기' : 'Close'}
        />
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center border border-[#d7a9a6] bg-[#f8ebe7] text-[#a12f35]">
          <Swords className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="text-[11px] font-bold tracking-widest text-[#a12f35] uppercase">
          {isKo ? '결투 선전포고' : 'PK DECLARATION'}
        </div>
        <h2 id={titleId} className="mt-1 text-lg font-extrabold text-[#241c17]">
          {isKo
            ? `${challenge.challengerName}님의 PK 도전!`
            : `Challenge from ${challenge.challengerName}!`}
        </h2>
        <p role="timer" className="mt-1.5 text-xs leading-relaxed text-[#574b42] tabular-nums">
          {isKo
            ? `수락 시 즉시 두 캐릭터가 대결합니다. (${(remainingMs / 1000).toFixed(1)}초 후 자동 거절)`
            : `Accept to start real-time PK combat. Auto-declines in ${(remainingMs / 1000).toFixed(1)}s.`}
        </p>

        <div
          role="progressbar"
          aria-label={isKo ? '결투 수락 남은 시간' : 'Remaining time to accept duel'}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pct)}
          className="mt-3 h-2 w-full overflow-hidden border border-[#ded3c7] bg-[#f5eee3]"
        >
          <div
            className="h-full bg-[#a12f35] transition-all duration-75 motion-reduce:transition-none"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            data-testid="quest-pk-accept-btn"
            disabled={isExpired}
            onClick={onAccept}
            className={`${overlayPrimary} flex min-h-[48px] items-center justify-center gap-1.5 text-sm uppercase disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <Swords className="h-4 w-4" aria-hidden="true" />
            <span>{isKo ? '수락' : 'Accept'}</span>
          </button>
          <button
            type="button"
            data-testid="quest-pk-decline-btn"
            onClick={onDecline}
            className={`${overlaySecondary} flex min-h-[48px] items-center justify-center text-sm uppercase`}
          >
            <span>{isKo ? '거절' : 'Decline'}</span>
          </button>
        </div>
      </QuestOverlayPanel>
    </div>
  );
};
