import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpCircle, Check, Coins, UserPlus, Users, X } from 'lucide-react';
import type { QuestEquipItem, QuestLang } from '../types';
import {
  MAX_DISTRICT_LEVEL,
  MAX_DISTRICT_WORKERS,
  TOWN_DISTRICT_DEFS,
  TOWN_DISTRICT_ORDER,
  assignDistrictWorkerState,
  collectDistrictReward,
  getDistrictCap,
  getDistrictGoldPerMin,
  getDistrictUpgradeCost,
  getDistrictWorkerCost,
  isDistrictRewardReady,
  loadTownState,
  saveTownState,
  tickTownProduction,
  upgradeDistrictState,
  type TownDistrictId,
  type TownManagementState,
} from '../townManagement';

interface FloatingGoldPop {
  uid: number;
  districtId: TownDistrictId;
  text: string;
}

interface KingsmarchMapOverlayProps {
  lang: QuestLang;
  heroGold: number;
  heroLevel: number;
  variant?: 'overview' | 'modal';
  controlledTown?: TownManagementState;
  controlledSelectedId?: TownDistrictId | null;
  onControlledSelect?: (id: TownDistrictId | null) => void;
  onSpendGold: (amount: number) => boolean;
  onGrantGold: (amount: number) => void;
  onGrantItems: (items: QuestEquipItem[]) => void;
  onNotify?: (msg: string) => void;
  onTownStateChange?: (state: TownManagementState) => void;
}

export const KingsmarchMapOverlay: React.FC<KingsmarchMapOverlayProps> = ({
  lang,
  heroGold,
  heroLevel,
  variant = 'overview',
  controlledTown,
  controlledSelectedId,
  onControlledSelect,
  onSpendGold,
  onGrantGold,
  onGrantItems,
  onNotify,
  onTownStateChange,
}) => {
  const isKo = lang === 'ko';
  const [internalTown, setInternalTown] = useState<TownManagementState>(() => loadTownState());
  const internalTownRef = useRef<TownManagementState>(internalTown);
  internalTownRef.current = internalTown;
  const onTownStateChangeRef = useRef(onTownStateChange);
  onTownStateChangeRef.current = onTownStateChange;
  const [internalSelectedId, setInternalSelectedId] = useState<TownDistrictId | null>(null);
  const [floatingPops, setFloatingPops] = useState<FloatingGoldPop[]>([]);
  const popSeqRef = useRef<number>(0);
  const floatTimersRef = useRef<Set<number>>(new Set());

  const town = controlledTown ?? internalTown;
  const selectedId =
    controlledSelectedId !== undefined ? controlledSelectedId : internalSelectedId;
  const setSelectedId = (next: TownDistrictId | null) => {
    if (onControlledSelect) {
      onControlledSelect(next);
    } else {
      setInternalSelectedId(next);
    }
  };
  const updateTown = (next: TownManagementState) => {
    saveTownState(next);
    if (!controlledTown) {
      setInternalTown(next);
    }
    onTownStateChange?.(next);
  };

  // Real-time 1-second timestamp tick & persistence (supports offline accumulation on return; pauses when hidden)
  useEffect(() => {
    if (controlledTown) return;
    const syncNow = () => {
      if (document.hidden) return;
      const prev = internalTownRef.current;
      const next = tickTownProduction(prev, Date.now());
      if (next !== prev) {
        internalTownRef.current = next;
        setInternalTown(next);
        saveTownState(next);
        onTownStateChangeRef.current?.(next);
      }
    };
    syncNow();
    const timer = window.setInterval(syncNow, 1000);
    const onVisChange = () => {
      if (!document.hidden) syncNow();
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [controlledTown]);

  useEffect(() => {
    const timers = floatTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  // Close bottom-corner mini bar on Escape
  useEffect(() => {
    if (!selectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (onControlledSelect) {
          onControlledSelect(null);
        } else {
          setInternalSelectedId(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, onControlledSelect]);

  const spawnFloatText = (districtId: TownDistrictId, text: string) => {
    popSeqRef.current += 1;
    const uid = popSeqRef.current;
    setFloatingPops((prev) => [...prev, { uid, districtId, text }]);
    const tid = window.setTimeout(() => {
      floatTimersRef.current.delete(tid);
      setFloatingPops((prev) => prev.filter((p) => p.uid !== uid));
    }, 1300);
    floatTimersRef.current.add(tid);
  };

  const handleBuildingClick = (id: TownDistrictId, e: React.MouseEvent) => {
    e.stopPropagation();
    const fresh = tickTownProduction(town, Date.now());
    const ready = isDistrictRewardReady(fresh, id);

    if (ready) {
      const res = collectDistrictReward(fresh, id, heroLevel, lang, Date.now());
      if (res.gold > 0) {
        onGrantGold(res.gold);
        if (res.items.length > 0) {
          onGrantItems(res.items);
        }
        updateTown(res.nextState);
        spawnFloatText(id, `+${res.gold.toLocaleString()} Gold`);
        if (res.items.length > 0 && res.toast) {
          onNotify?.(res.toast);
        }
      }
      setSelectedId(id);
      return;
    }

    // No ready reward -> toggle bottom-corner mini control bar
    setSelectedId(selectedId === id ? null : id);
  };

  const handleUpgrade = (id: TownDistrictId) => {
    const cost = getDistrictUpgradeCost(town, id);
    if (cost === null) return;
    if (heroGold < cost || !onSpendGold(cost)) {
      onNotify?.(
        isKo
          ? `골드가 부족합니다! (필요: ${cost.toLocaleString()}G)`
          : `Not enough Gold! (Need ${cost.toLocaleString()}G)`,
      );
      return;
    }
    const next = upgradeDistrictState(town, id);
    updateTown(next);
    const def = TOWN_DISTRICT_DEFS[id];
    spawnFloatText(id, `Lv.${next.districts[id].level} UP!`);
    onNotify?.(
      isKo
        ? `${def.nameKo} Lv.${next.districts[id].level} 업그레이드 완료!`
        : `${def.nameEn} upgraded to Lv.${next.districts[id].level}!`,
    );
  };

  const handleAssignWorker = (id: TownDistrictId) => {
    const cost = getDistrictWorkerCost(town, id);
    if (cost === null) return;
    if (heroGold < cost || !onSpendGold(cost)) {
      onNotify?.(
        isKo
          ? `골드가 부족합니다! (필요: ${cost.toLocaleString()}G)`
          : `Not enough Gold! (Need ${cost.toLocaleString()}G)`,
      );
      return;
    }
    const next = assignDistrictWorkerState(town, id);
    updateTown(next);
    const def = TOWN_DISTRICT_DEFS[id];
    spawnFloatText(id, isKo ? `+1 일꾼` : `+1 Worker`);
    onNotify?.(
      isKo
        ? `${def.nameKo} 일꾼 배정 완료 (${next.districts[id].workers}/${MAX_DISTRICT_WORKERS})`
        : `Worker assigned to ${def.nameEn} (${next.districts[id].workers}/${MAX_DISTRICT_WORKERS})`,
    );
  };

  const selectedDef = selectedId ? TOWN_DISTRICT_DEFS[selectedId] : null;
  const selectedDist = selectedId ? town.districts[selectedId] : null;
  const selectedUpgradeCost = selectedId ? getDistrictUpgradeCost(town, selectedId) : null;
  const selectedWorkerCost = selectedId ? getDistrictWorkerCost(town, selectedId) : null;
  const selectedRate = selectedId ? getDistrictGoldPerMin(town, selectedId) : 0;
  const selectedCap = selectedId ? getDistrictCap(town, selectedId) : 0;

  const isOverview = variant === 'overview';

  return (
    <>
      {/* Modal-only embedded village plot (on Live World Map Overview, the 4 houses are drawn directly on the map canvas!) */}
      {!isOverview && (
      <div
        data-testid="kingsmarch-modal-map-plot"
        onClick={(e) => e.stopPropagation()}
        className="relative mt-2 w-full"
      >
        <div
          className="pointer-events-auto relative w-full rounded-sm border border-[#d6c79c]/75 bg-[#232f22]/90 px-2 py-2 font-mono shadow-[0_6px_20px_rgba(0,0,0,0.55)] backdrop-blur-[2px] sm:px-3"
        >
          {/* Compact Plot Header */}
          <div className="mb-4 flex items-center justify-between gap-2 text-[10px] font-extrabold text-[#f3e7c9] sm:mb-4 sm:text-[11px]">
            <span className="flex items-center gap-1.5 truncate">
              <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#4ade80]" aria-hidden="true" />
              <span className="truncate">
                {isKo ? '엘윈 마을 구역 (원클릭 수령 · 클릭 시 관리)' : 'Elwin Village Plot (1-Tap Collect · Tap to Manage)'}
              </span>
            </span>
            <span
              data-testid="kingsmarch-gold-display"
              className="flex shrink-0 items-center gap-1 rounded-sm border border-[#eab308]/50 bg-[#1a140f]/85 px-1.5 py-0.5 text-[10px] font-black text-[#fde047] tabular-nums"
            >
              <Coins className="h-3 w-3" aria-hidden="true" />
              {heroGold.toLocaleString()}G
            </span>
          </div>

          {/* 4 Village Buildings Grid: 회관 · 광산 · 농장 · 교역소 */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {TOWN_DISTRICT_ORDER.map((id) => {
              const def = TOWN_DISTRICT_DEFS[id];
              const dist = town.districts[id];
              const ready = isDistrictRewardReady(town, id);
              const pending = Math.floor(dist.pendingGold);
              const cap = getDistrictCap(town, id);
              const pct = Math.min(100, Math.round((dist.pendingGold / Math.max(1, cap)) * 100));
              const isSelected = selectedId === id;
              const popsForThis = floatingPops.filter((p) => p.districtId === id);

              return (
                <div key={id} className="relative">
                  {/* Sparkling Green Checkmark Reward Alert directly above building */}
                  {ready && (
                    <span
                      data-testid={`kingsmarch-ready-badge-${id}`}
                      aria-label={isKo ? `${def.shortKo} 보상 수령 가능` : `${def.shortEn} reward ready`}
                      className="km-badge-bounce pointer-events-none absolute -top-3.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-sm border border-[#14532d] bg-[#22c55e] px-1.5 py-0.5 text-[9px] font-black text-white tabular-nums shadow-md sm:text-[10px]"
                    >
                      <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                      <span>+{pending}G</span>
                    </span>
                  )}

                  {/* Floating '+500 Gold' Rise & Fade Animation */}
                  {popsForThis.map((pop) => (
                    <span
                      key={pop.uid}
                      data-testid={`kingsmarch-float-${id}`}
                      className="km-float-up pointer-events-none absolute -top-2 left-1/2 z-30 whitespace-nowrap font-mono text-xs font-black text-[#fde047] sm:text-sm"
                      style={{
                        textShadow: '-1px -1px 0 #1c1917, 1px -1px 0 #1c1917, -1px 1px 0 #1c1917, 1px 1px 0 #1c1917, 0 2px 4px rgba(0,0,0,0.85)',
                      }}
                    >
                      {pop.text}
                    </span>
                  ))}

                  <button
                    type="button"
                    data-testid={`kingsmarch-building-${id}`}
                    aria-pressed={isSelected}
                    aria-label={
                      isKo
                        ? `${def.nameKo} 레벨 ${dist.level}, 일꾼 ${dist.workers}/${MAX_DISTRICT_WORKERS}${ready ? `, 보상 +${pending}골드 수령 가능` : ''}`
                        : `${def.nameEn} Level ${dist.level}, Workers ${dist.workers}/${MAX_DISTRICT_WORKERS}${ready ? `, +${pending}G ready to collect` : ''}`
                    }
                    onClick={(e) => handleBuildingClick(id, e)}
                    className={`group relative flex min-h-[64px] w-full flex-col items-center justify-between rounded-sm border px-1 py-1.5 text-center transition-colors sm:min-h-[70px] sm:px-2 ${
                      isSelected
                        ? 'border-[#fde047] bg-[#364932] ring-1 ring-[#fde047]/70'
                        : ready
                          ? 'border-[#4ade80] bg-[#2c3f29] hover:bg-[#344b30]'
                          : 'border-[#8c7b60]/65 bg-[#1f291e]/95 hover:border-[#d6c79c] hover:bg-[#2a3829]'
                    }`}
                  >
                    {/* Building Roof Accent Strip */}
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-1 rounded-t-sm"
                      style={{ backgroundColor: def.accent }}
                    />

                    {/* Building Sprite & Short Name */}
                    <div className="mt-0.5 flex flex-col items-center gap-0.5">
                      <img
                        src={
                          id === 'hall'
                            ? '/quest-assets/buildings/town_hall.webp'
                            : id === 'mine'
                              ? '/quest-assets/buildings/frost_mine.webp'
                              : id === 'farm'
                                ? '/quest-assets/buildings/elwin_farm.webp'
                                : '/quest-assets/buildings/harbor_trade.webp'
                        }
                        alt={isKo ? def.nameKo : def.nameEn}
                        decoding="async"
                        className="h-10 w-10 object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)] sm:h-12 sm:w-12"
                        loading="lazy"
                      />
                      <span className="text-[11px] font-black text-[#faf7f0] sm:text-xs">
                        {isKo ? def.shortKo : def.shortEn}
                      </span>
                    </div>

                    {/* Level & Worker Count */}
                    <div className="flex items-center gap-1 text-[9px] font-bold text-[#d6ccb6] tabular-nums sm:text-[10px]">
                      <span className="text-[#fde047]">Lv.{dist.level}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Users className="h-2.5 w-2.5 text-sky-300" aria-hidden="true" />
                        {dist.workers}/{MAX_DISTRICT_WORKERS}
                      </span>
                    </div>

                    {/* Resource Progress Bar */}
                    <div className="mt-0.5 w-full">
                      <div
                        role="progressbar"
                        aria-label={isKo ? `${def.shortKo} 생산량` : `${def.shortEn} production`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={pct}
                        className="h-1.5 w-full overflow-hidden rounded-sm bg-[#111611]"
                      >
                        <div
                          className="h-full transition-all duration-500"
                          style={{
                            width: `${Math.max(4, pct)}%`,
                            backgroundColor: ready ? '#4ade80' : def.accent,
                          }}
                        />
                      </div>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      )}

      {/* Semi-Transparent Bottom-Corner Mini Control Bar (Shown ONLY when a building is clicked) */}
      {selectedDef && selectedDist && (
        <div
          data-testid="kingsmarch-mini-bar"
          role="region"
          aria-label={isKo ? `${selectedDef.nameKo} 관리 바` : `${selectedDef.nameEn} management bar`}
          onClick={(e) => e.stopPropagation()}
          className={
            isOverview
              ? 'fixed bottom-[max(100px,calc(96px+env(safe-area-inset-bottom)))] right-2 left-2 z-50 flex justify-end sm:bottom-[104px] sm:left-auto sm:right-4'
              : 'mt-2 flex justify-end'
          }
        >
          <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-sm border border-[#e5d4b3]/50 bg-[#1a1512]/90 px-2.5 py-2 font-mono text-[#faf7f0] shadow-[0_8px_24px_rgba(0,0,0,0.65)] backdrop-blur-md sm:w-auto sm:flex-nowrap sm:gap-3 sm:px-3">
            {/* Building Compact Summary */}
            <div className="flex min-w-0 items-center gap-2">
              <img
                src={
                  selectedDef.id === 'hall'
                    ? '/quest-assets/buildings/town_hall.webp'
                    : selectedDef.id === 'mine'
                      ? '/quest-assets/buildings/frost_mine.webp'
                      : selectedDef.id === 'farm'
                        ? '/quest-assets/buildings/elwin_farm.webp'
                        : '/quest-assets/buildings/harbor_trade.webp'
                }
                alt=""
                aria-hidden="true"
                decoding="async"
                className="h-8 w-8 shrink-0 object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)]"
              />
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1.5 text-xs font-black text-[#fef08a]">
                  <span className="truncate">{isKo ? selectedDef.nameKo : selectedDef.nameEn}</span>
                  <span className="rounded-sm bg-white/10 px-1 py-0.5 text-[10px] text-white">
                    Lv.{selectedDist.level}/{MAX_DISTRICT_LEVEL}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[10px] text-[#d6ccb6] tabular-nums">
                  <span>
                    +{selectedRate}G/{isKo ? '분' : 'm'} · {Math.floor(selectedDist.pendingGold)}/{selectedCap}G ·
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <Users className="h-3 w-3 text-sky-300" aria-hidden="true" />
                    {selectedDist.workers}/{MAX_DISTRICT_WORKERS}
                  </span>
                </div>
              </div>
            </div>

            {/* Upgrade & Assign Worker Buttons (44px+ touch targets) */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                data-testid="kingsmarch-upgrade-btn"
                disabled={selectedUpgradeCost === null}
                onClick={() => handleUpgrade(selectedDef.id)}
                className={`flex min-h-[44px] items-center gap-1 rounded-sm border px-2.5 text-[11px] font-black transition-colors ${
                  selectedUpgradeCost === null
                    ? 'cursor-not-allowed border-white/15 bg-white/5 text-white/40'
                    : heroGold >= selectedUpgradeCost
                      ? 'border-[#eab308]/70 bg-[#854d0e] text-[#fef9c3] hover:bg-[#a16207]'
                      : 'border-white/20 bg-white/10 text-white/65 hover:bg-white/15'
                }`}
              >
                <ArrowUpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {selectedUpgradeCost === null
                    ? 'MAX'
                    : isKo
                      ? `업그레이드 (${selectedUpgradeCost.toLocaleString()}G)`
                      : `Upgrade (${selectedUpgradeCost.toLocaleString()}G)`}
                </span>
              </button>

              <button
                type="button"
                data-testid="kingsmarch-worker-btn"
                disabled={selectedWorkerCost === null}
                onClick={() => handleAssignWorker(selectedDef.id)}
                className={`flex min-h-[44px] items-center gap-1 rounded-sm border px-2.5 text-[11px] font-black transition-colors ${
                  selectedWorkerCost === null
                    ? 'cursor-not-allowed border-white/15 bg-white/5 text-white/40'
                    : heroGold >= selectedWorkerCost
                      ? 'border-[#38bdf8]/70 bg-[#075985] text-[#e0f2fe] hover:bg-[#0369a1]'
                      : 'border-white/20 bg-white/10 text-white/65 hover:bg-white/15'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {selectedWorkerCost === null
                    ? isKo
                      ? '일꾼 MAX'
                      : 'MAX'
                    : isKo
                      ? `일꾼 배정 (${selectedWorkerCost.toLocaleString()}G)`
                      : `Worker (${selectedWorkerCost.toLocaleString()}G)`}
                </span>
              </button>

              <button
                type="button"
                data-testid="kingsmarch-mini-bar-close"
                aria-label={isKo ? '미니 바 닫기' : 'Close mini bar'}
                onClick={() => setSelectedId(null)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm border border-white/20 bg-white/10 text-white/80 hover:bg-white/20"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
