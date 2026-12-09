import React, { useEffect, useState } from 'react';
import { Navigation, Swords, Users, X } from 'lucide-react';
import type { IncomingPkChallenge, OnlinePeerSummary, QuestLang } from '../types';

export interface OnlinePlayersModalProps {
  lang: QuestLang;
  coopCount: number;
  peers: OnlinePeerSummary[];
  onMoveToPeer: (peerId: string) => void;
  onChallengePeer: (peerId: string) => void;
  onClose: () => void;
}

export const OnlinePlayersModal: React.FC<OnlinePlayersModalProps> = ({
  lang,
  coopCount,
  peers,
  onMoveToPeer,
  onChallengePeer,
  onClose,
}) => {
  const isKo = lang === 'ko';
  return (
    <div
      data-testid="quest-online-list-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bq-parchment-sheet relative flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-sm">
        <div className="flex items-center justify-between border-b-2 border-[#231e19] bg-[#24211e] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-sky-300" />
            <span className="bq-text-gold text-sm font-black">
              {isKo ? `실시간 접속 모험가 (${coopCount}명)` : `Online Adventurers (${coopCount})`}
            </span>
          </div>
          <button
            type="button"
            data-testid="quest-online-modal-close"
            onClick={onClose}
            aria-label={isKo ? '닫기' : 'Close'}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border-2 border-red-300/90 bg-red-600 text-white shadow-lg transition hover:bg-red-500 active:scale-95 active:bg-red-700"
          >
            <X className="h-5 w-5 stroke-[2.75]" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4 text-[#231f1a]">
          <p className="text-[11px] font-bold text-[#524635]">
            {isKo
              ? '이동 버튼을 누르면 해당 모험가 옆으로 워프해 함께 자동 사냥하고, 전투(빨강) 버튼을 누르면 PK 선전포고를 보냅니다.'
              : 'Tap Move to hunt alongside a player in AUTO mode, or Battle (Red) to declare a PK duel.'}
          </p>

          {peers.length === 0 ? (
            <div className="bq-row rounded-sm px-3 py-6 text-center text-xs font-bold text-[#5c5140]">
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
                  className="bq-row flex items-center justify-between gap-2 rounded-sm px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-black text-[#1f1912]">
                      {peer.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] font-bold text-[#5c5140]">
                      <span>EP {peer.stageId}</span>
                      <span>·</span>
                      <span>
                        HP {peer.hp}/{peer.maxHp}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      data-testid={`quest-peer-move-${peer.peerId}`}
                      onClick={() => onMoveToPeer(peer.peerId)}
                      className="bq-btn-emerald flex min-h-[44px] min-w-[60px] items-center justify-center gap-1 px-2.5 text-xs font-black"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      <span>{isKo ? '이동' : 'Move'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`quest-peer-pk-${peer.peerId}`}
                      onClick={() => onChallengePeer(peer.peerId)}
                      className="bq-btn-red flex min-h-[44px] min-w-[60px] items-center justify-center gap-1 px-2.5 text-xs font-black"
                    >
                      <Swords className="h-3.5 w-3.5" />
                      <span>{isKo ? '전투' : 'Battle'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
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
  const [remainingMs, setRemainingMs] = useState(() =>
    Math.max(0, challenge.expiresAt - Date.now()),
  );

  useEffect(() => {
    setRemainingMs(Math.max(0, challenge.expiresAt - Date.now()));
    const id = window.setInterval(() => {
      setRemainingMs(Math.max(0, challenge.expiresAt - Date.now()));
    }, 80);
    return () => window.clearInterval(id);
  }, [challenge.duelId, challenge.expiresAt]);

  const pct = Math.max(0, Math.min(100, (remainingMs / 3000) * 100));

  return (
    <div
      data-testid="quest-pk-challenge-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
    >
      <div className="bq-parchment-sheet relative w-full max-w-sm rounded-sm border-2 border-red-700/80 p-5 text-center shadow-2xl">
        <button
          type="button"
          data-testid="quest-pk-challenge-close"
          onClick={onDecline}
          aria-label={isKo ? '닫기' : 'Close'}
          className="absolute top-2.5 right-2.5 flex h-11 w-11 cursor-pointer items-center justify-center rounded-sm border-2 border-red-300/90 bg-red-600 text-white shadow-lg transition hover:bg-red-500 active:scale-95 active:bg-red-700"
        >
          <X className="h-5 w-5 stroke-[2.75]" />
        </button>
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-red-900/15 text-red-700 ring-2 ring-red-600/50">
          <Swords className="h-6 w-6 animate-pulse" />
        </div>
        <div className="text-[11px] font-black tracking-widest text-red-700 uppercase">
          {isKo ? '결투 선전포고' : 'PK DECLARATION'}
        </div>
        <h2 className="bq-text-gold mt-1 text-lg font-extrabold">
          {isKo
            ? `${challenge.challengerName}님의 PK 도전!`
            : `Challenge from ${challenge.challengerName}!`}
        </h2>
        <p className="mt-1.5 text-xs font-bold text-[#3f382d]">
          {isKo
            ? `수락 시 즉시 두 캐릭터가 대결합니다. (${(remainingMs / 1000).toFixed(1)}초 후 자동 거절)`
            : `Accept to start real-time PK combat. Auto-declines in ${(remainingMs / 1000).toFixed(1)}s.`}
        </p>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#3f382d]/25">
          <div
            className="h-full bg-gradient-to-r from-red-600 to-amber-500 transition-all duration-75"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            data-testid="quest-pk-accept-btn"
            onClick={onAccept}
            className="bq-btn-red flex min-h-[48px] items-center justify-center gap-1.5 text-sm font-black uppercase"
          >
            <Swords className="h-4 w-4" />
            <span>{isKo ? '수락' : 'Accept'}</span>
          </button>
          <button
            type="button"
            data-testid="quest-pk-decline-btn"
            onClick={onDecline}
            className="bq-btn-stone flex min-h-[48px] items-center justify-center text-sm font-black text-[#f3efe2] uppercase"
          >
            <span>{isKo ? '거절' : 'Decline'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
