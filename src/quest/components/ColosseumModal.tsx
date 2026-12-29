import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Bot, Check, Flame, Share2, Shield, Skull, Swords, Trophy, Users, Zap } from 'lucide-react';
import { shareQuestVictory } from '../shareBridge';
import {
  QuestOverlayClose,
  QuestOverlayPanel,
  overlayPrimary,
  overlaySecondary,
  overlaySection,
} from './QuestOverlayPanel';
import {
  buildColosseumAiOpponent,
  getColosseumPrestigeSummary,
  loadColosseumState,
  recordColosseumAiDefeat,
  recordColosseumAiVictory,
  type ColosseumState,
} from '../colosseumStore';
import type { HudSnapshot, QuestLang } from '../types';

export interface ColosseumModalProps {
  lang: QuestLang;
  hud: HudSnapshot;
  onClose: () => void;
  onGrantGold: (amount: number) => void;
  onChallengeOnlinePeer: (peerId: string) => void;
  onAnnounceResult: (textKo: string, textEn: string) => void;
  onColosseumStateChange?: (next: ColosseumState) => void;
}

export const ColosseumModal: React.FC<ColosseumModalProps> = ({
  lang,
  hud,
  onClose,
  onGrantGold,
  onChallengeOnlinePeer,
  onAnnounceResult,
  onColosseumStateChange,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const [tab, setTab] = useState<'ai' | 'pvp'>('ai');
  const [shareState, setShareState] = useState<'idle' | 'done'>('idle');
  const [colState, setColState] = useState<ColosseumState>(() => loadColosseumState());
  const [duelPhase, setDuelPhase] = useState<'lobby' | 'fighting' | 'victory' | 'defeat'>('lobby');
  const [autoBattle, setAutoBattle] = useState(false);

  const playerBaseMaxHp = Math.max(180, hud.maxHp || 240);
  const playerBaseAtk = Math.max(24, Math.round(28 + (hud.level || 1) * 4.5 + (hud.reincarnation || 0) * 14));

  const aiOpponent = useMemo(
    () => buildColosseumAiOpponent(hud.level || 1, playerBaseMaxHp, colState),
    [hud.level, playerBaseMaxHp, colState],
  );

  const [playerHp, setPlayerHp] = useState(playerBaseMaxHp);
  const [aiHp, setAiHp] = useState(aiOpponent.maxHp);
  const [guarding, setGuarding] = useState(false);
  const [heavyReadyAt, setHeavyReadyAt] = useState(0);
  const [battleLog, setBattleLog] = useState<string[]>([]);
  const [lastRewardGold, setLastRewardGold] = useState(0);

  const playerHpRef = useRef(playerHp);
  playerHpRef.current = playerHp;
  const aiHpRef = useRef(aiHp);
  aiHpRef.current = aiHp;
  const guardingRef = useRef(guarding);
  guardingRef.current = guarding;

  const startAiDuel = () => {
    const opp = buildColosseumAiOpponent(hud.level || 1, playerBaseMaxHp, colState);
    setPlayerHp(playerBaseMaxHp);
    setAiHp(opp.maxHp);
    playerHpRef.current = playerBaseMaxHp;
    aiHpRef.current = opp.maxHp;
    setGuarding(false);
    guardingRef.current = false;
    setHeavyReadyAt(0);
    setBattleLog([
      isKo
        ? `[${opp.nameKo}] (전투력 배율 ${opp.scalePct}%) 투기장 입장!`
        : `[${opp.nameEn}] (Power ${opp.scalePct}%) enters the arena!`,
    ]);
    setDuelPhase('fighting');
  };

  const pushLog = (line: string) => {
    setBattleLog((prev) => [...prev.slice(-6), line]);
  };

  const prestige = useMemo(() => getColosseumPrestigeSummary(colState), [colState]);

  const finishVictory = (opp = aiOpponent) => {
    const prevTier = getColosseumPrestigeSummary(colState).activeTier;
    const next = recordColosseumAiVictory();
    const nextTier = getColosseumPrestigeSummary(next).activeTier;
    setColState(next);
    onColosseumStateChange?.(next);
    setLastRewardGold(opp.rewardGold);
    onGrantGold(opp.rewardGold);
    setDuelPhase('victory');
    if (nextTier && (!prevTier || nextTier.minWins > prevTier.minWins)) {
      const atkPct = Math.round((nextTier.atkMult - 1) * 100);
      onAnnounceResult(
        `[${hud.playerName}]님이 콜로세움 위상 [${nextTier.nameKo}] 달성! (계정 영구 ATK +${atkPct}% · 치명 +${nextTier.critChanceBonus}%)`,
        `[${hud.playerName}] unlocked Colosseum Prestige [${nextTier.nameEn}]! (Account ATK +${atkPct}% · CRIT +${nextTier.critChanceBonus}%)`,
      );
    } else if (next.aiKillStreak >= 3) {
      onAnnounceResult(
        `[${hud.playerName}]님이 콜로세움 AI ${next.aiKillStreak}연속 처치(킬 스트릭)를 달성했습니다! (+${opp.rewardGold}G)`,
        `[${hud.playerName}] reached a ${next.aiKillStreak} Colosseum AI Kill Streak! (+${opp.rewardGold}G)`,
      );
    }
  };

  const finishDefeat = () => {
    const next = recordColosseumAiDefeat();
    setColState(next);
    onColosseumStateChange?.(next);
    setDuelPhase('defeat');
  };

  const performPlayerAttack = (heavy: boolean) => {
    if (duelPhase !== 'fighting') return;
    if (heavy && Date.now() < heavyReadyAt) return;
    if (heavy) {
      setHeavyReadyAt(Date.now() + 2500);
    }
    const raw = heavy
      ? Math.round(playerBaseAtk * (1.75 + Math.random() * 0.35))
      : Math.round(playerBaseAtk * (0.9 + Math.random() * 0.25));
    const dmg = Math.max(8, raw - Math.round(aiOpponent.def * 0.25));
    const nextAi = Math.max(0, aiHpRef.current - dmg);
    aiHpRef.current = nextAi;
    setAiHp(nextAi);
    pushLog(
      isKo
        ? `${heavy ? '[강타] 성검 강타!' : '[검격]'} 적에게 ${dmg} 피해!`
        : `${heavy ? '[HEAVY] Strike!' : '[SLASH]'} dealt ${dmg} DMG!`,
    );
    if (nextAi <= 0) {
      finishVictory(aiOpponent);
    }
  };

  const triggerGuard = () => {
    if (duelPhase !== 'fighting') return;
    setGuarding(true);
    guardingRef.current = true;
    pushLog(isKo ? '[방어] 아이기스 방패 전개 (다음 피해 65% 감소)' : '[GUARD] Shield Raised (-65% next damage)');
  };

  // AI turn ticker while fighting
  useEffect(() => {
    if (duelPhase !== 'fighting') return;
    const intervalMs = Math.max(580, 1250 - colState.aiKillStreak * 55);
    const id = window.setInterval(() => {
      if (aiHpRef.current <= 0 || playerHpRef.current <= 0) return;
      const isCrit = Math.random() * 100 < aiOpponent.critPct;
      let dmg = Math.round(aiOpponent.atk * (0.85 + Math.random() * 0.3) * (isCrit ? 1.55 : 1));
      if (guardingRef.current) {
        dmg = Math.max(2, Math.round(dmg * 0.35));
        guardingRef.current = false;
        setGuarding(false);
      }
      const nextP = Math.max(0, playerHpRef.current - dmg);
      playerHpRef.current = nextP;
      setPlayerHp(nextP);
      pushLog(
        isKo
          ? `${aiOpponent.nameKo}의 ${isCrit ? '치명타 ' : ''}반격! -${dmg} HP`
          : `${aiOpponent.nameEn} ${isCrit ? 'CRIT ' : ''}hit for -${dmg} HP`,
      );
      if (nextP <= 0) {
        finishDefeat();
      }
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [duelPhase, aiOpponent, colState.aiKillStreak]);

  // Optional auto-duel loop
  useEffect(() => {
    if (duelPhase !== 'fighting' || !autoBattle) return;
    const id = window.setInterval(() => {
      if (aiHpRef.current <= 0 || playerHpRef.current <= 0) return;
      const canHeavy = Date.now() >= heavyReadyAt;
      performPlayerAttack(canHeavy);
    }, 650);
    return () => window.clearInterval(id);
  }, [duelPhase, autoBattle, heavyReadyAt]);

  const onlinePeers = hud.onlinePeers || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241c17]/60 p-3 font-mono sm:p-5"
      data-testid="quest-colosseum-modal"
    >
      <QuestOverlayPanel labelledBy={titleId} onDismiss={onClose} className="max-w-lg p-4 sm:p-5">
        <QuestOverlayClose
          testId="quest-colosseum-close"
          onClick={onClose}
          label={isKo ? '콜로세움 닫기' : 'Close Colosseum'}
        />

        <div className="flex items-start gap-2.5 pr-10">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#a12f35]/40 bg-[#f8ebe7] text-[#a12f35]">
            <Swords className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-black text-[#241c17] sm:text-lg">
              {isKo ? '엘윈 콜로세움 투기장' : 'Elwin Colosseum Arena'}
            </h2>
            <p className="text-[11px] font-semibold text-[#574b42]">
              {isKo
                ? 'AI를 연속 처치할수록 더욱 강한 검투사가 등장하며, 접속 중인 실제 유저와도 결투할 수 있습니다.'
                : 'Each AI kill scales up stronger challengers. You can also duel live online players!'}
            </p>
          </div>
        </div>

        {/* Kill Streak & Records Banner */}
        <div
          data-testid="colosseum-streak-summary"
          className={`${overlaySection} mt-3 grid grid-cols-3 gap-2 p-2.5 text-center`}
        >
          <div>
            <div className="text-[10px] font-bold text-[#6c5e50]">
              {isKo ? '현재 연속 처치' : 'Kill Streak'}
            </div>
            <div
              data-testid="colosseum-kill-streak"
              className="mt-0.5 text-sm font-black text-[#a12f35] tabular-nums"
            >
              {isKo ? `${colState.aiKillStreak}연킬` : `${colState.aiKillStreak} Streak`}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold text-[#6c5e50]">
              {isKo ? '최고 연승' : 'Best Streak'}
            </div>
            <div className="mt-0.5 text-sm font-black text-[#704c24] tabular-nums">
              {colState.bestKillStreak}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold text-[#6c5e50]">
              {isKo ? '누적 AI 처치' : 'Total AI Kills'}
            </div>
            <div className="mt-0.5 text-sm font-black text-[#241c17] tabular-nums">
              {colState.totalAiKills}
            </div>
          </div>
          <div
            data-testid="colosseum-prestige-strip"
            className="col-span-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#ded3c7] pt-2 text-left text-[11px]"
          >
            <span className="font-black text-[#704c24]">
              {prestige.activeTier
                ? isKo
                  ? `검투사 위상 · ${prestige.activeTier.nameKo}`
                  : `Gladiator Prestige · ${prestige.activeTier.nameEn}`
                : isKo
                  ? '검투사 위상 · 미해금'
                  : 'Gladiator Prestige · Locked'}
            </span>
            <span className="font-bold text-[#365f4d] tabular-nums">
              {prestige.activeTier
                ? `ATK +${Math.round((prestige.activeTier.atkMult - 1) * 100)}% · CRIT +${prestige.activeTier.critChanceBonus}% · GOLD +${Math.round(prestige.activeTier.goldBonus * 100)}%`
                : isKo
                  ? '첫 승리 시 영구 ATK +4% · 치명 +2% 해금'
                  : '1st win unlocks permanent ATK +4% · CRIT +2%'}
            </span>
            {prestige.nextTier && prestige.activeTier && (
              <span className="w-full text-[10px] font-semibold text-[#6c5e50] tabular-nums">
                {isKo
                  ? `다음 단계 [${prestige.nextTier.nameKo}]: 누적 ${prestige.nextTier.minWins}승 또는 ${prestige.nextTier.minStreak}연승`
                  : `Next [${prestige.nextTier.nameEn}]: ${prestige.nextTier.minWins} Wins or ${prestige.nextTier.minStreak} Streak`}
              </span>
            )}
          </div>
          {(colState.bestKillStreak > 0 || colState.totalAiKills > 0) && (
            <div className="col-span-3 border-t border-[#ded3c7] pt-2">
              <button
                type="button"
                data-testid="colosseum-share-streak-btn"
                onClick={async () => {
                  const res = await shareQuestVictory({
                    lang,
                    mode: 'colosseum',
                    episode: hud.episode || 1,
                    stageTitle: isKo ? '엘윈 콜로세움' : 'Elwin Colosseum',
                    heroName: hud.playerName || (isKo ? '카단' : 'Kadan'),
                    streak: Math.max(colState.aiKillStreak, colState.bestKillStreak, 1),
                    kills: colState.totalAiKills,
                    reincarnation: hud.reincarnation,
                    level: hud.level,
                  });
                  if (res === 'shared' || res === 'copied') {
                    setShareState('done');
                    window.setTimeout(() => setShareState('idle'), 2400);
                  }
                }}
                className={`${overlaySecondary} flex min-h-[44px] w-full items-center justify-center gap-1.5 px-3 text-xs font-black`}
              >
                {shareState === 'done' ? (
                  <Check className="h-4 w-4 text-[#365f4d]" aria-hidden="true" />
                ) : (
                  <Share2 className="h-4 w-4 text-[#704c24]" aria-hidden="true" />
                )}
                <span>
                  {shareState === 'done'
                    ? isKo
                      ? '도전장 링크가 복사되었습니다'
                      : 'Challenge Link Copied'
                    : isKo
                      ? `콜로세움 ${Math.max(colState.aiKillStreak, colState.bestKillStreak, 1)}연승 도전장 공유`
                      : `Share ${Math.max(colState.aiKillStreak, colState.bestKillStreak, 1)}-Win Challenge`}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Mode Tabs: AI Duel vs Online User PvP */}
        <div className="mt-3 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="colosseum-tab-ai"
            onClick={() => setTab('ai')}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 border px-3 text-xs font-black transition ${
              tab === 'ai'
                ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                : 'border-[#ded3c7] bg-[#f5eee3] text-[#574b42] hover:bg-[#efe6d8]'
            }`}
          >
            <Bot className="h-4 w-4" aria-hidden="true" />
            <span>{isKo ? 'AI 검투사 결투' : 'AI Gladiator Duel'}</span>
          </button>
          <button
            type="button"
            data-testid="colosseum-tab-pvp"
            onClick={() => setTab('pvp')}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 border px-3 text-xs font-black transition ${
              tab === 'pvp'
                ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                : 'border-[#ded3c7] bg-[#f5eee3] text-[#574b42] hover:bg-[#efe6d8]'
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>
              {isKo ? `실제 사용자 결투 (${onlinePeers.length})` : `Live User PvP (${onlinePeers.length})`}
            </span>
          </button>
        </div>

        {tab === 'ai' ? (
          <div className="mt-3 space-y-3">
            {/* AI Opponent Card */}
            <div className="flex items-center gap-3 border border-[#ded3c7] bg-[#f5eee3] p-3">
              <img
                src={aiOpponent.portraitUrl}
                alt=""
                className="h-14 w-14 shrink-0 border border-[#9c7432] bg-[#f5eee3] object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="border border-[#a12f35]/40 bg-[#f8ebe7] px-1.5 py-0.5 text-[10px] font-black text-[#a12f35]">
                    {isKo ? `Tier ${aiOpponent.tier} · 강도 ${aiOpponent.scalePct}%` : `Tier ${aiOpponent.tier} · ${aiOpponent.scalePct}% Power`}
                  </span>
                  <span className="text-[10px] font-bold text-[#704c24]">
                    +{aiOpponent.rewardGold}G
                  </span>
                </div>
                <div className="mt-1 truncate text-sm font-black text-[#241c17]">
                  {isKo ? aiOpponent.nameKo : aiOpponent.nameEn}
                </div>
                <div className="text-[11px] font-semibold text-[#574b42] tabular-nums">
                  HP {aiOpponent.maxHp.toLocaleString()} · ATK {aiOpponent.atk} · CRIT {aiOpponent.critPct}%
                </div>
              </div>
            </div>

            {duelPhase === 'lobby' && (
              <button
                type="button"
                data-testid="colosseum-start-ai-btn"
                onClick={startAiDuel}
                className={`${overlayPrimary} flex min-h-[48px] w-full items-center justify-center gap-2 text-sm font-black`}
              >
                <Swords className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isKo
                    ? `${colState.aiKillStreak + 1}연승 도전 결투 시작`
                    : `Start Duel for ${colState.aiKillStreak + 1} Streak`}
                </span>
              </button>
            )}

            {duelPhase === 'fighting' && (
              <div className="space-y-2.5 border border-[#ded3c7] bg-[#faf7f0] p-3">
                <div className="space-y-1.5">
                  <div>
                    <div className="flex justify-between text-[11px] font-bold">
                      <span className="text-[#365f4d]">{hud.playerName}</span>
                      <span className="tabular-nums">{playerHp} / {playerBaseMaxHp}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden border border-[#cfc3b5] bg-[#e9dfc9]">
                      <div
                        className="h-full bg-[#365f4d] transition-all"
                        style={{ width: `${Math.max(0, Math.min(100, (playerHp / playerBaseMaxHp) * 100))}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold">
                      <span className="text-[#a12f35]">{isKo ? aiOpponent.nameKo : aiOpponent.nameEn}</span>
                      <span className="tabular-nums">{aiHp} / {aiOpponent.maxHp}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden border border-[#cfc3b5] bg-[#e9dfc9]">
                      <div
                        className="h-full bg-[#a12f35] transition-all"
                        style={{ width: `${Math.max(0, Math.min(100, (aiHp / aiOpponent.maxHp) * 100))}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  <button
                    type="button"
                    data-testid="colosseum-atk-btn"
                    onClick={() => performPlayerAttack(false)}
                    className={`${overlayPrimary} flex min-h-[44px] items-center justify-center gap-1 text-xs`}
                  >
                    <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isKo ? '기본 공격' : 'Strike'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="colosseum-heavy-btn"
                    onClick={() => performPlayerAttack(true)}
                    disabled={Date.now() < heavyReadyAt}
                    className={`${overlaySecondary} flex min-h-[44px] items-center justify-center gap-1 text-xs disabled:opacity-50`}
                  >
                    <Zap className="h-3.5 w-3.5 text-[#b25b1d]" aria-hidden="true" />
                    <span>{isKo ? '강타 스킬' : 'Heavy'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="colosseum-guard-btn"
                    onClick={triggerGuard}
                    className={`${overlaySecondary} flex min-h-[44px] items-center justify-center gap-1 text-xs`}
                  >
                    <Shield className="h-3.5 w-3.5 text-[#365f4d]" aria-hidden="true" />
                    <span>{isKo ? '방어' : 'Guard'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="colosseum-auto-btn"
                    onClick={() => setAutoBattle((v) => !v)}
                    className={`flex min-h-[44px] items-center justify-center gap-1 border px-2 text-xs font-black ${
                      autoBattle
                        ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                        : 'border-[#ded3c7] bg-[#f5eee3] text-[#241c17]'
                    }`}
                  >
                    <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{autoBattle ? 'AUTO ON' : 'AUTO'}</span>
                  </button>
                </div>

                <div className="max-h-24 space-y-0.5 overflow-y-auto border border-[#ded3c7] bg-[#f5eee3] p-2 text-[11px] text-[#3f382d]">
                  {battleLog.map((line, idx) => (
                    <div key={idx}>{line}</div>
                  ))}
                </div>
              </div>
            )}

            {duelPhase === 'victory' && (
              <div
                data-testid="colosseum-victory-box"
                className="space-y-2.5 border border-[#365f4d] bg-[#edf5f0] p-3 text-center"
              >
                <div className="flex items-center justify-center gap-1.5 text-sm font-black text-[#284b3c]">
                  <Trophy className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
                  <span>
                    {isKo
                      ? `승리! ${colState.aiKillStreak}연속 처치 달성 (+${lastRewardGold}G)`
                      : `Victory! ${colState.aiKillStreak} Kill Streak (+${lastRewardGold}G)`}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-[#365f4d]">
                  {isKo
                    ? `다음 AI 도전자가 강도 ${aiOpponent.scalePct}%로 더욱 강력해졌습니다!`
                    : `Next AI challenger scaled up to ${aiOpponent.scalePct}% power!`}
                </p>
                <button
                  type="button"
                  data-testid="colosseum-next-challenger-btn"
                  onClick={startAiDuel}
                  className={`${overlayPrimary} flex min-h-[46px] w-full items-center justify-center gap-1.5 text-xs font-black`}
                >
                  <Swords className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isKo ? '강화된 다음 AI 바로 도전' : 'Fight Stronger AI Next'}
                  </span>
                </button>
              </div>
            )}

            {duelPhase === 'defeat' && (
              <div
                data-testid="colosseum-defeat-box"
                className="space-y-2.5 border border-[#d7a9a6] bg-[#f8ebe7] p-3 text-center"
              >
                <div className="flex items-center justify-center gap-1.5 text-sm font-black text-[#852229]">
                  <Skull className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isKo ? '패배 — 연속 처치가 0으로 초기화되었습니다' : 'Defeated — Kill Streak reset to 0'}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="colosseum-retry-btn"
                  onClick={startAiDuel}
                  className={`${overlayPrimary} flex min-h-[46px] w-full items-center justify-center text-xs font-black`}
                >
                  {isKo ? '1연승부터 재도전' : 'Retry Duel'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {onlinePeers.length === 0 ? (
              <div className="border border-[#ded3c7] bg-[#f5eee3] p-4 text-center">
                <p className="text-xs font-bold text-[#574b42]">
                  {isKo
                    ? '현재 투기장에 대기 중인 다른 모험가가 없습니다. AI 검투사 결투로 연승을 쌓아보세요!'
                    : 'No other online adventurers connected right now. Build your streak against Arena AI!'}
                </p>
                <button
                  type="button"
                  onClick={() => setTab('ai')}
                  className={`${overlayPrimary} mt-3 inline-flex min-h-[44px] items-center justify-center px-4 text-xs font-black`}
                >
                  {isKo ? 'AI 결투로 전환' : 'Switch to AI Duel'}
                </button>
              </div>
            ) : (
              <div className="max-h-60 space-y-1.5 overflow-y-auto">
                {onlinePeers.map((peer) => (
                  <div
                    key={peer.peerId}
                    className="flex items-center justify-between gap-2 border border-[#ded3c7] bg-[#f5eee3] p-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-black text-[#241c17]">{peer.name}</div>
                      <div className="text-[10px] font-semibold text-[#574b42] tabular-nums">
                        EP {peer.stageId} · HP {peer.hp}/{peer.maxHp}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`colosseum-pvp-challenge-${peer.peerId}`}
                      onClick={() => {
                        onChallengeOnlinePeer(peer.peerId);
                        onClose();
                      }}
                      className={`${overlayPrimary} flex min-h-[44px] shrink-0 items-center justify-center gap-1 px-3 text-xs font-black`}
                    >
                      <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isKo ? 'PK 결투 신청' : 'Challenge PK'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </QuestOverlayPanel>
    </div>
  );
};
