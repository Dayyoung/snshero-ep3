import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Anchor, Coins, Gift, Pickaxe, Plus, Ship, Sprout, Star, Users, Wheat } from 'lucide-react';
import { QuestOverlayClose, QuestOverlayPanel } from './QuestOverlayPanel';
import {
  TRADE_ROUTES,
  getNextWorkerOffer,
  getSectorOutputPerMin,
  getTownProsperitySummary,
  loadTownState,
  resolveShipmentRewards,
  saveTownState,
  tickTownProduction,
  type TownManagementState,
  type TownSectorId,
  type TradeRouteDef,
} from '../townManagement';
import type { QuestEquipItem, QuestLang } from '../types';

export interface ElwinKingsmarchModalProps {
  lang: QuestLang;
  heroGold: number;
  heroLevel: number;
  onSpendGold: (amount: number) => boolean;
  onGrantGold: (amount: number) => void;
  onGrantItems: (items: QuestEquipItem[]) => void;
  onNotify?: (msg: string) => void;
  onClose: () => void;
}

export const ElwinKingsmarchModal: React.FC<ElwinKingsmarchModalProps> = ({
  lang,
  heroGold,
  heroLevel,
  onSpendGold,
  onGrantGold,
  onGrantItems,
  onNotify,
  onClose,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const [tab, setTab] = useState<'overview' | 'farming' | 'mining' | 'trade'>('overview');
  const [town, setTown] = useState<TownManagementState>(() => {
    const loaded = tickTownProduction(loadTownState());
    saveTownState(loaded);
    return loaded;
  });
  const townRef = useRef<TownManagementState>(town);
  townRef.current = town;
  const [now, setNow] = useState<number>(() => Date.now());
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const runTick = () => {
      if (document.hidden) return;
      const ts = Date.now();
      setNow(ts);
      const prev = townRef.current;
      const next = tickTownProduction(prev, ts);
      if (next !== prev) {
        townRef.current = next;
        saveTownState(next);
        setTown(next);
      }
    };
    const timer = window.setInterval(runTick, 1000);
    const onVisibility = () => {
      if (!document.hidden) runTick();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const farmRate = useMemo(() => getSectorOutputPerMin(town, 'farming'), [town]);
  const mineRate = useMemo(() => getSectorOutputPerMin(town, 'mining'), [town]);
  const tradePower = useMemo(() => getSectorOutputPerMin(town, 'trade'), [town]);

  const handleHire = (sector: TownSectorId) => {
    const offer = getNextWorkerOffer(town, sector);
    if (!offer) return;
    if (heroGold < offer.hireCost || !onSpendGold(offer.hireCost)) {
      setFeedback(
        isKo
          ? `골드가 부족합니다! (필요: ${offer.hireCost.toLocaleString()}G)`
          : `Not enough Gold! (Need ${offer.hireCost.toLocaleString()}G)`,
      );
      return;
    }
    const next: TownManagementState = {
      ...town,
      workers: [...town.workers, offer],
      cropsCap: sector === 'farming' ? town.cropsCap + 120 : town.cropsCap,
      oreCap: sector === 'mining' ? town.oreCap + 120 : town.oreCap,
      lastTickAt: Date.now(),
    };
    setTown(next);
    saveTownState(next);
    const msg = isKo
      ? `${offer.nameKo} 주민을 고용했습니다! (+${offer.outputPerMin}/분)`
      : `Hired ${offer.nameEn}! (+${offer.outputPerMin}/min)`;
    setFeedback(msg);
    onNotify?.(msg);
  };

  const handleSellResources = (kind: 'crops' | 'ore') => {
    const qty = Math.floor(kind === 'crops' ? town.crops : town.ore);
    if (qty <= 0) {
      setFeedback(isKo ? '판매할 자원이 없습니다.' : 'No resources to sell.');
      return;
    }
    const unitGold = kind === 'crops' ? 4 : 6;
    const earned = qty * unitGold;
    const next: TownManagementState = {
      ...town,
      crops: kind === 'crops' ? town.crops - qty : town.crops,
      ore: kind === 'ore' ? town.ore - qty : town.ore,
      totalGoldEarned: town.totalGoldEarned + earned,
      lastTickAt: Date.now(),
    };
    setTown(next);
    saveTownState(next);
    onGrantGold(earned);
    const msg = isKo
      ? `${kind === 'crops' ? '농작물' : '광석'} ${qty}개를 판매해 +${earned.toLocaleString()}G를 획득했습니다!`
      : `Sold ${qty} ${kind === 'crops' ? 'Crops' : 'Ore'} for +${earned.toLocaleString()}G!`;
    setFeedback(msg);
    onNotify?.(msg);
  };

  const handleLaunchShipment = (route: TradeRouteDef) => {
    if (town.activeShipment) {
      setFeedback(isKo ? '이미 무역선이 항해 중입니다!' : 'A trade ship is already at sea!');
      return;
    }
    if (town.crops < route.cropCost || town.ore < route.oreCost) {
      setFeedback(
        isKo
          ? `화물이 부족합니다! (농작물 ${route.cropCost} · 광석 ${route.oreCost} 필요)`
          : `Need ${route.cropCost} Crops & ${route.oreCost} Ore to launch!`,
      );
      return;
    }
    const speedFactor = Math.max(0.55, 1 - tradePower * 0.004);
    const durMs = Math.round(route.durationSec * 1000 * speedFactor);
    const ts = Date.now();
    const next: TownManagementState = {
      ...town,
      crops: Number((town.crops - route.cropCost).toFixed(2)),
      ore: Number((town.ore - route.oreCost).toFixed(2)),
      activeShipment: {
        routeId: route.id,
        startedAt: ts,
        arrivesAt: ts + durMs,
        cropSent: route.cropCost,
        oreSent: route.oreCost,
        tradePower,
      },
      lastTickAt: ts,
    };
    setTown(next);
    saveTownState(next);
    const msg = isKo
      ? `${route.nameKo} 무역선이 출항했습니다! (${Math.ceil(durMs / 1000)}초 소요)`
      : `${route.nameEn} departed! (Arrives in ${Math.ceil(durMs / 1000)}s)`;
    setFeedback(msg);
    onNotify?.(msg);
  };

  const handleClaimShipment = () => {
    if (!town.activeShipment || now < town.activeShipment.arrivesAt) return;
    const reward = resolveShipmentRewards(town.activeShipment, heroLevel, lang);
    const next: TownManagementState = {
      ...town,
      activeShipment: null,
      totalShipmentsDone: town.totalShipmentsDone + 1,
      totalGoldEarned: town.totalGoldEarned + reward.gold,
      lastTickAt: Date.now(),
    };
    setTown(next);
    saveTownState(next);
    onGrantGold(reward.gold);
    onGrantItems(reward.items);
    setFeedback(reward.summary);
    onNotify?.(reward.summary);
  };

  const renderSectorPanel = (sector: TownSectorId) => {
    const workers = town.workers.filter((w) => w.sector === sector);
    const offer = getNextWorkerOffer(town, sector);
    const rate = getSectorOutputPerMin(town, sector);
    const title =
      sector === 'farming'
        ? isKo
          ? '엘윈 농장 (자동 재배)'
          : 'Elwin Farms (Auto-Grow)'
        : sector === 'mining'
          ? isKo
            ? '엘윈 광산 (자동 채굴)'
            : 'Elwin Mines (Auto-Mine)'
          : isKo
            ? '엘윈 항구 무역 길드'
            : 'Elwin Port Trade Guild';
    const SectorIcon = sector === 'farming' ? Wheat : sector === 'mining' ? Pickaxe : Ship;

    return (
      <div className="space-y-3">
        <div className="bq-row-active flex flex-wrap items-center justify-between gap-2 p-3">
          <div>
            <div className="flex items-center gap-1.5 text-sm font-black text-[#231f1a]">
              <SectorIcon className="h-4 w-4 text-[#8c6b22]" aria-hidden="true" />
              <span>{title}</span>
            </div>
            <div className="text-[11px] font-bold text-[#524b3e]">
              {sector === 'trade'
                ? isKo
                  ? `무역단 역량: +${rate} (보상 +${Math.round(rate * 1.5)}% · 항해 단축)`
                  : `Trade Power: +${rate} (+${Math.round(rate * 1.5)}% rewards & faster voyages)`
                : isKo
                  ? `현재 생산량: 분당 +${rate}개 · 고용 주민 ${workers.length}/5명`
                  : `Output: +${rate}/min · Workers ${workers.length}/5`}
            </div>
          </div>
          {sector !== 'trade' && (
            <button
              type="button"
              onClick={() => handleSellResources(sector === 'farming' ? 'crops' : 'ore')}
              className="bq-btn-stone min-h-[44px] px-3 py-1.5 text-xs font-black text-[#241c17] cursor-pointer"
            >
              {sector === 'farming'
                ? isKo
                  ? `작물 판매 (${Math.floor(town.crops)}개 → ${(Math.floor(town.crops) * 4).toLocaleString()}G)`
                  : `Sell Crops (${Math.floor(town.crops)} → ${(Math.floor(town.crops) * 4).toLocaleString()}G)`
                : isKo
                  ? `광석 판매 (${Math.floor(town.ore)}개 → ${(Math.floor(town.ore) * 6).toLocaleString()}G)`
                  : `Sell Ore (${Math.floor(town.ore)} → ${(Math.floor(town.ore) * 6).toLocaleString()}G)`}
            </button>
          )}
        </div>

        {/* Employed Workers */}
        <div className="space-y-1.5">
          <div className="text-xs font-black text-[#231f1a] flex items-center gap-1.5">
            <Users className="h-4 w-4 text-[#8c6b22]" aria-hidden="true" />
            {isKo ? '배치된 주민' : 'Assigned Villagers'} ({workers.length}/5)
          </div>
          {workers.length === 0 ? (
            <div className="bq-row p-3 text-xs font-bold text-[#6b6252]">
              {isKo ? '아직 배치된 주민이 없습니다. 아래에서 주민을 고용하세요!' : 'No villagers assigned yet. Hire below!'}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {workers.map((w) => (
                <div key={w.id} className="bq-row flex items-center justify-between p-2.5 text-xs">
                  <div>
                    <div className="font-black text-[#231f1a]">{isKo ? w.nameKo : w.nameEn}</div>
                    <div className="text-[10px] font-bold text-[#524b3e]">
                      {isKo ? `숙련 ${w.rank}등급` : `Rank ${w.rank}`}
                    </div>
                  </div>
                  <span className="rounded-sm border border-[#9c7432] bg-[#efe3ce] px-2 py-0.5 text-[10px] font-black text-[#704c24]">
                    +{w.outputPerMin}/{isKo ? '분' : 'm'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Hire New Worker */}
        {offer ? (
          <button
            type="button"
            data-testid={`kingsmarch-hire-${sector}`}
            onClick={() => handleHire(sector)}
            className="bq-btn-red flex min-h-[46px] w-full cursor-pointer items-center justify-between px-3.5 py-2 text-xs font-black text-white"
          >
            <span className="flex items-center gap-1.5">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {isKo
                ? `주민 고용: ${offer.nameKo} (+${offer.outputPerMin}/분)`
                : `Hire: ${offer.nameEn} (+${offer.outputPerMin}/min)`}
            </span>
            <span className="rounded-sm border border-[#d6c29d]/35 bg-[#241c17]/38 px-2 py-0.5 text-[11px] text-[#f4d483]">
              {offer.hireCost.toLocaleString()}G
            </span>
          </button>
        ) : (
          <div className="bq-row flex items-center justify-center gap-1.5 p-2.5 text-center text-xs font-black text-emerald-800">
            <Star className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            <span>{isKo ? '최대 인원(5/5) 고용 완료!' : 'Max Workers (5/5) Hired!'}</span>
          </div>
        )}
      </div>
    );
  };

  const shipRemainSec = town.activeShipment
    ? Math.max(0, Math.ceil((town.activeShipment.arrivesAt - now) / 1000))
    : 0;
  const shipReady = Boolean(town.activeShipment && now >= town.activeShipment.arrivesAt);

  return (
    <div
      className="fixed inset-0 z-[76] flex items-center justify-center bg-[#241c17]/65 p-2.5 sm:p-5 font-mono"
      data-testid="elwin-kingsmarch-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <QuestOverlayPanel labelledBy={titleId} onDismiss={onClose} className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden">
        <QuestOverlayClose
          onClick={onClose}
          label={isKo ? '닫기' : 'Close'}
          testId="kingsmarch-close-btn"
        />

        {/* Header */}
        <div className="flex min-h-[60px] items-center justify-between gap-2 border-b border-[#ded3c7] px-4 py-3.5 pr-16">
          <div className="flex min-w-0 items-center gap-2">
            <Anchor className="h-5 w-5 shrink-0 text-[#8c6b22]" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id={titleId} className="text-base font-extrabold text-[#231f1a] sm:text-lg">
                {isKo ? '엘윈 마을 경영소' : 'Elwin Town Management'}
              </h2>
              <p className="text-[11px] font-bold text-[#524b3e]">
                {isKo
                  ? '주민을 고용해 농사·채광 자원을 모으고 무역선으로 골드와 전설 장비를 획득하세요.'
                  : 'Hire villagers to farm & mine resources, then dispatch trade ships for Gold & Mythic gear.'}
              </p>
              {(() => {
                const pros = getTownProsperitySummary(town);
                return (
                  <p
                    data-testid="kingsmarch-prosperity-summary"
                    className="mt-1 text-[11px] font-bold text-[#704c24]"
                  >
                    {pros.activeTier
                      ? isKo
                        ? `영지 번영 · ${pros.activeTier.nameKo} (총 Lv.${pros.totalDistrictLevel}): 공격 +${Math.round((pros.activeTier.atkMult - 1) * 100)}% · 체력 +${Math.round((pros.activeTier.hpMult - 1) * 100)}% · 골드 +${pros.activeTier.goldBonus}% · 경험치 +${pros.activeTier.expBonus}%${pros.nextTier ? ` (다음: 총 Lv.${pros.nextTier.minTotalLevel})` : ' (최고 단계)'}`
                        : `Prosperity · ${pros.activeTier.nameEn} (Total Lv.${pros.totalDistrictLevel}): ATK +${Math.round((pros.activeTier.atkMult - 1) * 100)}% · HP +${Math.round((pros.activeTier.hpMult - 1) * 100)}% · Gold +${pros.activeTier.goldBonus}% · EXP +${pros.activeTier.expBonus}%${pros.nextTier ? ` (Next: Total Lv.${pros.nextTier.minTotalLevel})` : ' (MAX)'}`
                      : pros.nextTier
                        ? isKo
                          ? `영지 번영 오라: 구역 합산 Lv.${pros.nextTier.minTotalLevel} 달성 시 영웅 공격 +${Math.round((pros.nextTier.atkMult - 1) * 100)}% · 체력 +${Math.round((pros.nextTier.hpMult - 1) * 100)}% · 골드 +${pros.nextTier.goldBonus}% (현재 총 Lv.${pros.totalDistrictLevel})`
                          : `Kingdom Prosperity: Reach Total District Lv.${pros.nextTier.minTotalLevel} for Hero ATK +${Math.round((pros.nextTier.atkMult - 1) * 100)}% · HP +${Math.round((pros.nextTier.hpMult - 1) * 100)}% · Gold +${pros.nextTier.goldBonus}% (Now Lv.${pros.totalDistrictLevel})`
                        : null}
                  </p>
                );
              })()}
            </div>
          </div>
        </div>

        {/* Resource Summary Strip */}
        <div className="grid grid-cols-3 gap-2 border-b border-[#ded3c7] bg-[#f4ecdd] px-4 py-2.5 text-center">
          <div className="rounded-sm border border-[#c7b89c] bg-[#fdfaf0] p-1.5">
            <div className="flex items-center justify-center gap-1 text-[10px] font-black text-emerald-800">
              <Wheat className="h-3.5 w-3.5" aria-hidden="true" />
              {isKo ? '농작물' : 'Crops'}
            </div>
            <div className="text-xs font-black tabular-nums text-[#231f1a]" data-testid="kingsmarch-crops-val">
              {Math.floor(town.crops)} / {town.cropsCap}
            </div>
            <div className="text-[10px] font-bold tabular-nums text-[#524b3e]">+{farmRate}/{isKo ? '분' : 'm'}</div>
          </div>
          <div className="rounded-sm border border-[#c7b89c] bg-[#fdfaf0] p-1.5">
            <div className="flex items-center justify-center gap-1 text-[10px] font-black text-amber-800">
              <Pickaxe className="h-3.5 w-3.5" aria-hidden="true" />
              {isKo ? '광석' : 'Ore'}
            </div>
            <div className="text-xs font-black tabular-nums text-[#231f1a]" data-testid="kingsmarch-ore-val">
              {Math.floor(town.ore)} / {town.oreCap}
            </div>
            <div className="text-[10px] font-bold tabular-nums text-[#524b3e]">+{mineRate}/{isKo ? '분' : 'm'}</div>
          </div>
          <div className="rounded-sm border border-[#c7b89c] bg-[#fdfaf0] p-1.5">
            <div className="flex items-center justify-center gap-1 text-[10px] font-black text-[#8c6b22]">
              <Coins className="h-3.5 w-3.5" aria-hidden="true" />
              {isKo ? '보유 골드' : 'Gold'}
            </div>
            <div className="text-xs font-black tabular-nums text-[#231f1a]">{heroGold.toLocaleString()}G</div>
            <div className="text-[10px] font-bold text-[#524b3e]">
              {isKo ? `무역 ${town.totalShipmentsDone}회` : `${town.totalShipmentsDone} Trips`}
            </div>
          </div>
        </div>

        {/* 4 Tabs */}
        <div
          role="tablist"
          aria-label={isKo ? '마을 경영소 탭' : 'Town management tabs'}
          className="grid grid-cols-4 gap-1.5 border-b border-[#ded3c7] px-4 py-2"
        >
          {(
            [
              { id: 'overview', ko: '종합', en: 'Overview', Icon: null },
              { id: 'farming', ko: '농사', en: 'Farm', Icon: Wheat },
              { id: 'mining', ko: '채광', en: 'Mine', Icon: Pickaxe },
              { id: 'trade', ko: '무역', en: 'Trade', Icon: Ship },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              data-testid={`kingsmarch-tab-${t.id}`}
              onClick={() => setTab(t.id)}
              className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-sm border text-xs font-black transition ${
                tab === t.id
                  ? 'bq-row-active border-[#8c6b22] text-[#231f1a]'
                  : 'bq-row border-[#c7b89c] text-[#524b3e]'
              }`}
            >
              {t.Icon && <t.Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              <span>{isKo ? t.ko : t.en}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 space-y-3">
          {feedback && (
            <div
              role="status"
              aria-live="polite"
              className="bq-row-active px-3 py-2 text-xs font-black text-[#231f1a]"
            >
              {feedback}
            </div>
          )}

          {/* Active Shipment Banner */}
          {town.activeShipment && (
            <div className="bq-row-active flex flex-wrap items-center justify-between gap-2 p-3">
              <div className="flex items-center gap-2">
                <Ship className="h-5 w-5 shrink-0 text-[#1e4d73]" aria-hidden="true" />
                <div>
                  <div className="text-xs font-black tabular-nums text-[#231f1a]">
                    {shipReady
                      ? isKo
                        ? '무역선 귀환 완료! 보상을 수령하세요!'
                        : 'Trade Ship Returned! Claim your loot!'
                      : isKo
                        ? `무역선 항해 중... (남은 시간: ${shipRemainSec}초)`
                        : `Trade Ship at sea... (${shipRemainSec}s left)`}
                  </div>
                  <div className="text-[11px] font-bold text-[#524b3e]">
                    {isKo
                      ? `선적 화물: 작물 ${town.activeShipment.cropSent} · 광석 ${town.activeShipment.oreSent}`
                      : `Cargo: ${town.activeShipment.cropSent} Crops · ${town.activeShipment.oreSent} Ore`}
                  </div>
                </div>
              </div>
              {shipReady && (
                <button
                  type="button"
                  data-testid="kingsmarch-claim-ship-btn"
                  onClick={handleClaimShipment}
                  className="bq-btn-red inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 px-4 py-2 text-xs font-black text-white"
                >
                  <Gift className="h-4 w-4" aria-hidden="true" />
                  <span>{isKo ? '무역 보상 수령' : 'Claim Loot'}</span>
                </button>
              )}
            </div>
          )}

          {tab === 'overview' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="bq-row p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-emerald-800">
                    <Sprout className="h-4 w-4" aria-hidden="true" />
                    {isKo ? '농사 현황' : 'Farming Status'}
                  </div>
                  <div className="text-[11px] font-bold text-[#524b3e]">
                    {isKo
                      ? `농부 ${town.workers.filter((w) => w.sector === 'farming').length}명이 분당 +${farmRate}개 작물 재배 중`
                      : `${town.workers.filter((w) => w.sector === 'farming').length} farmers producing +${farmRate}/min`}
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('farming')}
                    className="bq-btn-stone min-h-[44px] w-full cursor-pointer text-xs font-black text-[#241c17]"
                  >
                    {isKo ? '농사 · 농부 고용 관리' : 'Manage Farm & Workers'}
                  </button>
                </div>

                <div className="bq-row p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-amber-800">
                    <Pickaxe className="h-4 w-4" aria-hidden="true" />
                    {isKo ? '채광 현황' : 'Mining Status'}
                  </div>
                  <div className="text-[11px] font-bold text-[#524b3e]">
                    {isKo
                      ? `광부 ${town.workers.filter((w) => w.sector === 'mining').length}명이 분당 +${mineRate}개 광석 채굴 중`
                      : `${town.workers.filter((w) => w.sector === 'mining').length} miners producing +${mineRate}/min`}
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('mining')}
                    className="bq-btn-stone min-h-[44px] w-full cursor-pointer text-xs font-black text-[#241c17]"
                  >
                    {isKo ? '채광 · 광부 고용 관리' : 'Manage Mine & Workers'}
                  </button>
                </div>
              </div>

              <div className="bq-row-active p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-black text-[#1e4d73]">
                    <Ship className="h-4 w-4" aria-hidden="true" />
                    {isKo ? '항구 무역선 파견 (초전설 수수께끼 갑옷 획득처!)' : 'Port Trade Ships (Mythic Enigma Armor Drop!)'}
                  </span>
                </div>
                <p className="text-[11px] font-bold text-[#524b3e]">
                  {isKo
                    ? '농작물과 광석을 무역선에 실어 보내면 대량 골드와 전설~초전설 장비(대시 1초 수수께끼 갑옷 포함)를 가져옵니다.'
                    : 'Ship crops & ore to nearby kingdoms for massive Gold and Legendary–Mythic gear (including 1s Dash Enigma Armor).'}
                </p>
                <button
                  type="button"
                  onClick={() => setTab('trade')}
                  className="bq-btn-red flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 text-xs font-black text-white"
                >
                  <Ship className="h-4 w-4" aria-hidden="true" />
                  <span>{isKo ? '무역선 출항하러 가기' : 'Go to Trade Port'}</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'farming' && renderSectorPanel('farming')}
          {tab === 'mining' && renderSectorPanel('mining')}

          {tab === 'trade' && (
            <div className="space-y-3">
              {renderSectorPanel('trade')}
              <div className="space-y-2 pt-1">
                <div className="text-xs font-black text-[#231f1a]">
                  {isKo ? '출항 가능 항로 선택' : 'Select Trade Route'}
                </div>
                {TRADE_ROUTES.map((r) => {
                  const canAfford = town.crops >= r.cropCost && town.ore >= r.oreCost && !town.activeShipment;
                  return (
                    <div
                      key={r.id}
                      className="bq-row flex flex-col justify-between gap-2 p-3 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 text-xs font-black text-[#231f1a]">
                          <Ship className="h-3.5 w-3.5 shrink-0 text-[#1e4d73]" aria-hidden="true" />
                          <span>{isKo ? r.nameKo : r.nameEn}</span>
                        </div>
                        <div className="text-[11px] font-bold text-[#524b3e]">
                          {isKo ? r.descKo : r.descEn}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px] font-black tabular-nums text-[#704c24]">
                          <span>{isKo ? '필요:' : 'Cost:'}</span>
                          <Wheat className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                          <span>{r.cropCost}</span>
                          <span>·</span>
                          <Pickaxe className="h-3 w-3 text-amber-700" aria-hidden="true" />
                          <span>{r.oreCost}</span>
                          <span>· {isKo ? `소요 ${r.durationSec}초` : `${r.durationSec}s`}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`kingsmarch-launch-${r.id}`}
                        disabled={!canAfford}
                        onClick={() => handleLaunchShipment(r)}
                        className={`min-h-[44px] shrink-0 rounded-sm px-3.5 py-2 text-xs font-black text-white transition ${
                          canAfford ? 'bq-btn-red cursor-pointer' : 'bg-[#8d8674] opacity-65 cursor-not-allowed'
                        }`}
                      >
                        {isKo ? '출항' : 'Launch'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </QuestOverlayPanel>
    </div>
  );
};
