import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Dices,
  GitBranch,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import {
  DIA_CLASSES,
  DIA_CLASS_MAP,
  type DiaClassId,
} from './diaSkillsData';
import {
  closeEp4SetupModal,
  completeEp4Setup,
  getDiaRpgState,
  investDiaSkill,
  openEp4SetupModal,
  pickDiaSkillChoices,
  respecClassAndFullReset,
  respecStatsOnly,
  setDiaUiMode,
  subscribeDiaRpg,
  type DiaRuntimeUiState,
} from './diaRpgState';
import { DiaClassEmblem } from './DiaSkillIcons';
import { DiaSkillTreePanel } from './DiaSkillTreePanel';
import { getDiaClassPortraitUrl, getDiaSkillIconUrl } from './diaSkillSpriteMap';
import {
  DiaCharacterPanel,
  DiaInventoryPanel,
  type DiaInvSubTab,
} from './DiaCharacterAndInventory';

type ActiveWindow = null | 'sheet' | 'skill_picker' | 'skills' | 'sanctuary';
type MobileTab = 'character' | 'skills' | 'inventory';
type SanctuaryConfirm = null | { mode: 'stats' } | { mode: 'class'; targetClassId: DiaClassId };

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

export const DiaRpgOverlay: React.FC = () => {
  const [state, setState] = useState<DiaRuntimeUiState>(() => getDiaRpgState());
  const [activeWindow, setActiveWindow] = useState<ActiveWindow>(null);
  const [assignTargetSlot, setAssignTargetSlot] = useState<0 | 1 | 2 | 3 | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileTab>('character');
  const [sheetSubTab, setSheetSubTab] = useState<DiaInvSubTab>('gear');

  // Diablo II Campfire Character Select (Nickname + 8-Class Lineup)
  const [ep4Nickname, setEp4Nickname] = useState<string>(
    state.profile.nickname || (state.lang === 'ko' ? '카단' : 'Kadan'),
  );
  const [ep4ClassId, setEp4ClassId] = useState<DiaClassId>(state.profile.classId || 'paladin');

  // Continuous 3-choice skill picker reroll/refresh nonce & hovered card sync
  const [pickerNonce, setPickerNonce] = useState<number>(1);
  const [lastPickedSkillMsg, setLastPickedSkillMsg] = useState<string>('');
  const [hoveredPickerSkillId, setHoveredPickerSkillId] = useState<string | null>(null);

  // Class Change Sanctuary local state
  const [sanctuaryTargetClass, setSanctuaryTargetClass] = useState<DiaClassId>(
    state.profile.classId || 'paladin',
  );
  const [sanctuaryConfirm, setSanctuaryConfirm] = useState<SanctuaryConfirm>(null);
  const [showMobilePickerTree, setShowMobilePickerTree] = useState<boolean>(false);

  useEffect(() => {
    const unsub = subscribeDiaRpg((next) => {
      setState(next);
    });
    const onCleared = () => {
      const fresh = getDiaRpgState();
      setState(fresh);
      setActiveWindow(null);
      setAssignTargetSlot(null);
      setEp4Nickname(fresh.lang === 'ko' ? '카단' : 'Kadan');
      setEp4ClassId('paladin');
      setLastPickedSkillMsg('');
      setSanctuaryConfirm(null);
    };
    const onOpenSkillTree = (e: Event) => {
      const custom = e as CustomEvent<{ slotIndex?: 0 | 1 | 2 | 3 | null }>;
      const slot = custom.detail?.slotIndex;
      setAssignTargetSlot(slot === 0 || slot === 1 || slot === 2 || slot === 3 ? slot : null);
      setActiveWindow('skills');
    };
    window.addEventListener('snshero:quest-save-cleared', onCleared);
    window.addEventListener('snshero:open-dia-skill-tree', onOpenSkillTree);
    return () => {
      unsub();
      window.removeEventListener('snshero:quest-save-cleared', onCleared);
      window.removeEventListener('snshero:open-dia-skill-tree', onOpenSkillTree);
    };
  }, []);

  useEffect(() => {
    if (state.showEp4Modal) {
      setEp4Nickname(state.profile.nickname || (state.lang === 'ko' ? '카단' : 'Kadan'));
      setEp4ClassId(state.profile.classId || 'paladin');
    }
  }, [state.showEp4Modal, state.profile.nickname, state.profile.classId, state.lang]);

  useEffect(() => {
    if (activeWindow === 'sanctuary') {
      setSanctuaryTargetClass(state.profile.classId || 'paladin');
      setSanctuaryConfirm(null);
    }
    if (activeWindow === 'skill_picker') {
      setPickerNonce((n) => n + 1);
      setLastPickedSkillMsg('');
      setHoveredPickerSkillId(null);
    }
  }, [activeWindow, state.profile.classId]);

  // Inject all /dia RPG menu items (Character/Stats, Skill Picker, Skill Tree, Gear, Sanctuary)
  // directly into QuestApp's #quest-game-menu hamburger drawer so mobile viewports stay uncluttered!
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const closeHamburgerDrawer = () => {
      const toggleBtn = document.querySelector(
        'button[data-testid="quest-hamburger-btn"]',
      ) as HTMLButtonElement | null;
      if (toggleBtn) toggleBtn.click();
    };

    const escapeHtml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const injectDiaHamburgerSubmenu = () => {
      const menuNav = document.getElementById('quest-game-menu');
      if (!menuNav) return;

      const curState = getDiaRpgState();
      const isKo = curState.lang === 'ko';
      const curCls = curState.profile.classId ? DIA_CLASS_MAP[curState.profile.classId] : null;
      const heroName = escapeHtml(curState.profile.nickname || (isKo ? '카단' : 'Kadan'));
      const classLabel = curCls
        ? isKo
          ? curCls.nameKo
          : curCls.nameEn
        : isKo
          ? '미전직'
          : 'Novice';
      const statPts = curState.profile.unspentStatPoints;
      const skillPts = curState.profile.unspentSkillPoints;

      let container = menuNav.querySelector(
        '[data-testid="dia-menu-rpg-group"]',
      ) as HTMLDivElement | null;

      const renderItemsHtml = () => {
        const statBadge =
          statPts > 0
            ? `<span style="background:#a12f35;color:#faf7f0;padding:1px 6px;border-radius:3px;font-size:10px;font-weight:900;font-variant-numeric:tabular-nums;">+${statPts}</span>`
            : `<span style="color:#574b42;font-size:10px;font-weight:800;">C</span>`;
        const skillBadge =
          skillPts > 0
            ? `<span style="background:#a12f35;color:#faf7f0;padding:1px 6px;border-radius:3px;font-size:10px;font-weight:900;font-variant-numeric:tabular-nums;">+${skillPts}</span>`
            : `<span style="color:#574b42;font-size:10px;font-weight:800;">T</span>`;
        const treeBadge =
          skillPts > 0
            ? `<span style="background:#a12f35;color:#faf7f0;padding:1px 6px;border-radius:3px;font-size:10px;font-weight:900;font-variant-numeric:tabular-nums;">+${skillPts}</span>`
            : `<span style="color:#704c24;font-size:10px;font-weight:800;">D2</span>`;

        return `
          <div style="display:flex;align-items:center;justify-content:space-between;padding:4px 8px 2px;font-size:10px;font-weight:900;color:#704c24;letter-spacing:0.04em;">
            <span>${heroName} · ${escapeHtml(classLabel)}</span>
            <span>Lv.${curState.profile.level || 1}</span>
          </div>
          <button type="button" data-dia-action="char" data-testid="dia-menu-char-btn" class="bq-row flex min-h-[42px] w-full items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95">
            <span style="display:flex;align-items:center;gap:6px;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#241c17" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              <span>${isKo ? '캐릭터 · 스탯' : 'Character & Stats'}</span>
            </span>
            ${statBadge}
          </button>
          <button type="button" data-dia-action="skill_picker" data-testid="dia-menu-skill-picker-btn" class="bq-row flex min-h-[42px] w-full items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95">
            <span style="display:flex;align-items:center;gap:6px;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#a12f35" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"></polyline><line x1="13" x2="19" y1="19" y2="13"></line><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"></polyline><line x1="5" x2="9" y1="14" y2="18"></line></svg>
              <span>${isKo ? '스킬 선택 (3택)' : 'Skill Picker'}</span>
            </span>
            ${skillBadge}
          </button>
          <button type="button" data-dia-action="skills" data-testid="dia-menu-skill-tree-btn" class="bq-row flex min-h-[42px] w-full items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95">
            <span style="display:flex;align-items:center;gap:6px;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#a12f35" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="6" y1="3" x2="6" y2="15"></line><circle cx="18" cy="6" r="3"></circle><circle cx="6" cy="18" r="3"></circle><path d="M18 9a9 9 0 0 1-9 9"></path></svg>
              <span>${isKo ? '스킬트리창' : 'Skill Tree'}</span>
            </span>
            ${treeBadge}
          </button>
          <button type="button" data-dia-action="inventory" data-testid="dia-menu-gear-btn" class="bq-row flex min-h-[42px] w-full items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95">
            <span style="display:flex;align-items:center;gap:6px;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#704c24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"></path><path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"></path><path d="M8 10h8"></path></svg>
              <span>${isKo ? '장비 · 보석 · 룬 · 물약' : 'D2 Gear · Runes · Potions'}</span>
            </span>
            <span style="color:#574b42;font-size:10px;font-weight:800;">I</span>
          </button>
          <button type="button" data-dia-action="cube" data-testid="dia-menu-cube-btn" class="bq-row flex min-h-[42px] w-full items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95">
            <span style="display:flex;align-items:center;gap:6px;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#a12f35" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"></path><path d="m3.3 7 8.7 5 8.7-5"></path><path d="M12 22V12"></path></svg>
              <span>${isKo ? '호라드림의 함 · 도감' : 'Horadric Cube & Odds'}</span>
            </span>
            <span style="color:#a12f35;font-size:10px;font-weight:800;">H</span>
          </button>
          <button type="button" data-dia-action="sanctuary" data-testid="dia-menu-sanctuary-btn" class="bq-row flex min-h-[42px] w-full items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95">
            <span style="display:flex;align-items:center;gap:6px;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#365f4d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"></path><path d="M21 3v5h-5"></path><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"></path><path d="M8 16H3v5"></path></svg>
              <span>${isKo ? '전직성소' : 'Class Sanctuary'}</span>
            </span>
            <span style="color:#574b42;font-size:10px;font-weight:800;">J</span>
          </button>
        `;
      };

      const sig = `${isKo ? 'ko' : 'en'}|${heroName}|${classLabel}|${curState.profile.level}|${statPts}|${skillPts}`;

      if (!container) {
        container = document.createElement('div');
        container.setAttribute('data-testid', 'dia-menu-rpg-group');
        container.style.cssText =
          'display:flex;flex-direction:column;gap:4px;padding:6px;margin:2px 0 4px;border:1px solid #cfc3b5;border-radius:4px;background:#f5eee3;';
        container.addEventListener('click', (e) => {
          const btn = (e.target as HTMLElement | null)?.closest('button[data-dia-action]') as HTMLButtonElement | null;
          if (!btn) return;
          e.preventDefault();
          e.stopPropagation();
          const action = btn.getAttribute('data-dia-action');
          closeHamburgerDrawer();
          if (action === 'char') {
            if (!getDiaRpgState().profile.classId) {
              openEp4SetupModal(false);
            } else {
              setMobileTab('character');
              setActiveWindow('sheet');
            }
          } else if (action === 'skill_picker') {
            setActiveWindow('skill_picker');
          } else if (action === 'skills') {
            setAssignTargetSlot(null);
            setActiveWindow('skills');
          } else if (action === 'inventory') {
            setSheetSubTab('gear');
            setMobileTab('inventory');
            setActiveWindow('sheet');
          } else if (action === 'cube') {
            setSheetSubTab('cube');
            setMobileTab('inventory');
            setActiveWindow('sheet');
          } else if (action === 'sanctuary') {
            setActiveWindow('sanctuary');
          }
        });

        const firstChild = menuNav.firstElementChild;
        if (firstChild && firstChild.nextSibling) {
          menuNav.insertBefore(container, firstChild.nextSibling);
        } else {
          menuNav.appendChild(container);
        }
      }

      if (container.getAttribute('data-dia-sig') !== sig) {
        container.setAttribute('data-dia-sig', sig);
        container.innerHTML = renderItemsHtml();
      }
    };

    injectDiaHamburgerSubmenu();
    const observer = new MutationObserver(() => {
      injectDiaHamburgerSubmenu();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [
    state.lang,
    state.profile.nickname,
    state.profile.classId,
    state.profile.level,
    state.profile.unspentStatPoints,
    state.profile.unspentSkillPoints,
  ]);

  // Global keyboard shortcuts: C (Character), T (3-Choice Skill Picker), I (Inventory), J (Sanctuary), Escape (Close)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;

      if (e.key === 'Escape') {
        if (sanctuaryConfirm) {
          e.preventDefault();
          e.stopPropagation();
          setSanctuaryConfirm(null);
          return;
        }
        if (activeWindow) {
          e.preventDefault();
          e.stopPropagation();
          setAssignTargetSlot(null);
          setActiveWindow(null);
          return;
        }
        if (state.showEp4Modal && state.profile.ep4SetupCompleted) {
          e.preventDefault();
          e.stopPropagation();
          closeEp4SetupModal();
          return;
        }
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableElement(e.target)) return;
      if (state.showEp4Modal) return;

      const key = e.key.toLowerCase();
      if (key === 'c') {
        e.preventDefault();
        setMobileTab('character');
        setActiveWindow((prev) => (prev === 'sheet' && mobileTab === 'character' ? null : 'sheet'));
      } else if (key === 'i') {
        e.preventDefault();
        setSheetSubTab('gear');
        setMobileTab('inventory');
        setActiveWindow((prev) => (prev === 'sheet' && mobileTab === 'inventory' && sheetSubTab === 'gear' ? null : 'sheet'));
      } else if (key === 'h') {
        e.preventDefault();
        setSheetSubTab('cube');
        setMobileTab('inventory');
        setActiveWindow((prev) => (prev === 'sheet' && sheetSubTab === 'cube' ? null : 'sheet'));
      } else if (key === 't') {
        e.preventDefault();
        setActiveWindow((prev) => (prev === 'skill_picker' ? null : 'skill_picker'));
      } else if (key === 'j') {
        e.preventDefault();
        setActiveWindow((prev) => (prev === 'sanctuary' ? null : 'sanctuary'));
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [activeWindow, mobileTab, sheetSubTab, sanctuaryConfirm, state.showEp4Modal, state.profile.ep4SetupCompleted]);

  const lang = state.lang;
  const cls = state.profile.classId ? DIA_CLASS_MAP[state.profile.classId] : null;
  const unspentSkills = state.profile.unspentSkillPoints;

  // 3-choice cards for the continuous Tower-style skill picker
  const skillChoices = useMemo(() => {
    if (activeWindow !== 'skill_picker' || !cls) return [];
    return pickDiaSkillChoices(state.profile, 3, { seedSalt: pickerNonce });
  }, [activeWindow, cls, state.profile, pickerNonce]);

  return (
    <div className="dia-rpg-root pointer-events-none fixed inset-0 z-[60] select-none">
      {/* Screen-reader live region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {state.announcement}
      </div>



      {/* =====================================================================
       * MODAL 1: Episode 4 Entry — Step 1 (Nickname First) -> Step 2 (8-Class)
       * Styled strictly per docs/Design.md
       * =================================================================== */}
      {state.showEp4Modal && (
        <div
          className="pointer-events-auto fixed inset-0 z-[75] flex h-[100dvh] items-center justify-center bg-black/85 p-1.5 sm:p-3 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dia-ep4-modal-title"
        >
          {(() => {
            const selectedCls = DIA_CLASS_MAP[ep4ClassId];
            return (
              <div
                data-testid="dia-campfire-select-modal"
                className="dia-campfire-stage relative flex max-h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-sm border border-amber-500/45 shadow-[0_24px_80px_rgba(0,0,0,0.95)]"
              >
                {/* Top Sanctuary Gothic Header */}
                <div className="relative z-20 flex shrink-0 items-center justify-between border-b border-amber-500/25 bg-black/65 px-3 py-2 sm:px-5 sm:py-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-amber-400/50 bg-amber-950/60">
                      <Sparkles size={16} color="#fbbf24" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-black uppercase tracking-[0.22em] text-amber-400/85">
                        SANCTUARY CAMPFIRE · DIABLO II
                      </p>
                      <h2
                        id="dia-ep4-modal-title"
                        className="truncate text-sm sm:text-lg font-black tracking-wide text-amber-100"
                      >
                        {lang === 'ko'
                          ? '영웅 선택 & 닉네임 설정'
                          : 'Select Your Hero & Enter Nickname'}
                      </h2>
                    </div>
                  </div>
                  {state.profile.ep4SetupCompleted && (
                    <button
                      type="button"
                      onClick={closeEp4SetupModal}
                      aria-label={lang === 'ko' ? '닫기' : 'Close'}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-amber-500/35 bg-black/60 text-amber-200 transition hover:border-amber-300 hover:bg-amber-950/60"
                    >
                      <X size={18} />
                    </button>
                  )}
                </div>

                {/* Middle Campfire Stage: 8 Heroes in 1 Row + Step-Forward Spotlight + Burning Campfire */}
                <div className="relative flex min-h-[270px] sm:min-h-[340px] flex-1 flex-col justify-between overflow-hidden px-2 pt-4 pb-3 sm:px-5 sm:pt-6">
                  {/* Ambient Firelight Glow & Rising Embers */}
                  <div className="dia-campfire-glow pointer-events-none" aria-hidden="true" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/90 via-black/45 to-transparent" aria-hidden="true" />

                  {/* Selected Hero Floating Banner */}
                  <div className="relative z-20 mb-2 text-center">
                    <div className="inline-flex items-center gap-2 rounded-sm border border-amber-400/45 bg-black/70 px-3 py-1 shadow-[0_0_20px_rgba(245,158,11,0.22)]">
                      <span className="text-xs sm:text-base font-black tracking-wide text-amber-200">
                        {lang === 'ko' ? selectedCls.nameKo : selectedCls.nameEn}
                      </span>
                      <span className="text-[10px] sm:text-xs font-bold text-amber-400/80">
                        {lang === 'ko' ? selectedCls.titleKo : selectedCls.titleEn}
                      </span>
                    </div>
                  </div>

                  {/* 1-Row 8-Hero Campfire Lineup */}
                  <div
                    role="radiogroup"
                    aria-label={lang === 'ko' ? '디아블로2 8직업 선택' : 'Select Diablo 2 Class'}
                    className="relative z-20 mx-auto flex w-full max-w-5xl items-end justify-start gap-1.5 overflow-x-auto px-2 pt-3 pb-7 sm:justify-center sm:gap-2.5 sm:overflow-visible sm:pb-9"
                  >
                    {DIA_CLASSES.map((c) => {
                      const active = ep4ClassId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          data-testid={`dia-campfire-hero-${c.id}`}
                          data-selected={active ? 'true' : 'false'}
                          onClick={() => setEp4ClassId(c.id)}
                          className="dia-campfire-hero group relative flex w-[84px] shrink-0 flex-col items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:w-[104px]"
                        >
                          {/* Golden Spotlight Aura behind selected hero */}
                          {active && (
                            <span
                              className="dia-campfire-spotlight pointer-events-none"
                              aria-hidden="true"
                            />
                          )}
                          <div
                            className={`relative h-[108px] w-[82px] overflow-hidden rounded-sm border-2 bg-[#120d0a] transition-all duration-300 sm:h-[144px] sm:w-[102px] ${
                              active
                                ? 'border-amber-300 shadow-[0_0_26px_rgba(251,191,36,0.65),0_14px_24px_rgba(0,0,0,0.9)]'
                                : 'border-stone-700/80 group-hover:border-amber-500/70 shadow-[0_8px_16px_rgba(0,0,0,0.8)]'
                            }`}
                          >
                            <img
                              src={getDiaClassPortraitUrl(c.id)}
                              alt={lang === 'ko' ? c.nameKo : c.nameEn}
                              decoding="async"
                              className="h-full w-full object-cover object-top"
                            />
                            <div
                              className={`pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t ${
                                active
                                  ? 'from-amber-950/90 via-black/40 to-transparent'
                                  : 'from-black/85 via-black/35 to-transparent'
                              }`}
                            />
                            <span
                              className={`absolute inset-x-0 bottom-1 truncate px-1 text-center text-[10px] sm:text-xs font-black tracking-tight ${
                                active ? 'text-amber-200 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]' : 'text-stone-300'
                              }`}
                            >
                              {lang === 'ko' ? c.nameKo : c.nameEn}
                            </span>
                          </div>
                          {/* Ground Shadow Pedestal */}
                          <span
                            className={`mt-1.5 h-2 rounded-full transition-all duration-300 ${
                              active
                                ? 'w-20 bg-amber-400/45 blur-[3px]'
                                : 'w-14 bg-black/70 blur-[2px]'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>

                  {/* Center Foreground Burning Campfire */}
                  <div className="pointer-events-none relative z-10 -mt-6 flex justify-center sm:-mt-8">
                    <img
                      src="/dia-assets/campfire.png"
                      alt=""
                      decoding="async"
                      className="dia-campfire-flame h-16 w-16 object-contain sm:h-20 sm:w-20"
                    />
                  </div>
                </div>

                {/* Bottom Gothic Control Deck: Selected Hero Details + Nickname + Start */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    completeEp4Setup(ep4Nickname, ep4ClassId);
                  }}
                  className="relative z-20 shrink-0 border-t border-amber-500/30 bg-[#120e0b]/95 px-3 py-3 sm:px-5 sm:py-3.5"
                  style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    {/* Selected Class Lore, Base Stats & 3 Skill Trees */}
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div
                        className="dia-class-portrait-frame shrink-0"
                        data-active="true"
                        style={{ width: 52, height: 52, minWidth: 52, minHeight: 52 }}
                      >
                        <img
                          src={getDiaClassPortraitUrl(selectedCls.id)}
                          alt=""
                          decoding="async"
                          className="dia-class-portrait-img"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-black text-amber-200">
                            {lang === 'ko' ? selectedCls.nameKo : selectedCls.nameEn}
                          </span>
                          <span className="text-[11px] font-bold text-stone-400">
                            {lang === 'ko' ? selectedCls.nameEn : selectedCls.nameKo}
                          </span>
                          <span className="text-[10px] font-bold text-amber-400/85">
                            · {selectedCls.trees.map((t) => (lang === 'ko' ? t.nameKo : t.nameEn)).join(' / ')}
                          </span>
                        </div>
                        <div className="dia-tabular flex flex-wrap gap-1.5 text-[10px] font-black text-amber-100/90">
                          <span className="rounded-sm border border-amber-500/30 bg-black/60 px-1.5 py-0.5">
                            STR {selectedCls.baseStats.str}
                          </span>
                          <span className="rounded-sm border border-amber-500/30 bg-black/60 px-1.5 py-0.5">
                            DEX {selectedCls.baseStats.dex}
                          </span>
                          <span className="rounded-sm border border-amber-500/30 bg-black/60 px-1.5 py-0.5">
                            VIT {selectedCls.baseStats.vit}
                          </span>
                          <span className="rounded-sm border border-amber-500/30 bg-black/60 px-1.5 py-0.5">
                            ENE {selectedCls.baseStats.ene}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Nickname Input + Start Adventure CTA */}
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:shrink-0">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="dia-ep4-nickname"
                          className="shrink-0 text-[11px] font-black text-amber-200/90"
                        >
                          {lang === 'ko' ? '닉네임' : 'Name'}
                        </label>
                        <input
                          id="dia-ep4-nickname"
                          type="text"
                          maxLength={16}
                          data-dia-ignore-cmd="true"
                          value={ep4Nickname}
                          onChange={(e) => setEp4Nickname(e.target.value)}
                          placeholder={lang === 'ko' ? '예: 카단, 성역의 기사...' : 'e.g. Kadan...'}
                          className="min-h-[44px] w-full sm:w-44 rounded-sm border border-amber-500/45 bg-black/75 px-3 text-sm font-black text-amber-100 placeholder-stone-500 focus:border-amber-300 focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        data-testid="dia-campfire-start-btn"
                        className="dia-crimson-btn min-h-[46px] w-full sm:w-auto px-6 text-sm font-black tracking-wide shadow-[0_0_20px_rgba(161,47,53,0.55)]"
                      >
                        {lang === 'ko'
                          ? `${selectedCls.nameKo}(으)로 시작`
                          : `Start as ${selectedCls.nameEn}`}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            );
          })()}
        </div>
      )}

      {/* =====================================================================
       * MODAL 2: Combined 3-Choice Skill Picker + Live Diablo 2 Skill Tree
       * D2 Survivors-style side-by-side layout
       * =================================================================== */}
      {activeWindow === 'skill_picker' && (
        <div
          className="pointer-events-auto fixed inset-0 z-[72] flex h-[100dvh] items-center justify-center bg-[#241c17]/60 p-2 sm:p-3"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dia-skill-picker-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveWindow(null);
          }}
        >
          <div
            className={`dia-paper-panel flex max-h-[90dvh] sm:max-h-[92dvh] w-full flex-col overflow-hidden rounded-sm ${
              cls ? 'max-w-6xl' : 'max-w-2xl'
            }`}
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-[#ded3c7] px-3 py-2.5 sm:px-4 sm:py-3">
              <div className="flex items-center gap-2.5">
                {cls && (
                  <div
                    className="dia-class-portrait-frame shrink-0"
                    data-active="true"
                    style={{ width: 44, height: 44, minWidth: 44, minHeight: 44 }}
                  >
                    <img
                      src={getDiaClassPortraitUrl(cls.id)}
                      alt=""
                      decoding="async"
                      className="dia-class-portrait-img"
                    />
                  </div>
                )}
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-[#704c24]">
                    {cls
                      ? lang === 'ko'
                        ? `${cls.nameKo} 전용 스킬 선택 · 스킬트리 실시간 연동`
                        : `${cls.nameEn} Class Skill Choice · Live Skill Tree`
                      : 'DIABLO 2 SKILL CHOICE'}
                  </p>
                  <h2 id="dia-skill-picker-title" className="text-base font-black text-[#241c17]">
                    {lang === 'ko'
                      ? '스킬트리를 보며 스킬을 선택하세요'
                      : 'Choose a Skill Alongside Your Skill Tree'}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveWindow(null)}
                aria-label={lang === 'ko' ? '닫기 (Esc)' : 'Close (Esc)'}
                className="dia-paper-btn flex h-10 w-10 items-center justify-center"
              >
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-4 space-y-3">
              {!cls ? (
                <div className="dia-paper-inset flex flex-col items-center gap-3 rounded-sm p-6 text-center">
                  <Sparkles size={26} color="#a12f35" aria-hidden="true" />
                  <p className="text-xs font-bold text-[#574b42]">
                    {lang === 'ko'
                      ? '먼저 닉네임과 디아블로2 직업을 선택해야 스킬을 배울 수 있습니다.'
                      : 'Choose your nickname and Diablo 2 class first.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveWindow(null);
                      openEp4SetupModal(false);
                    }}
                    className="dia-crimson-btn min-h-[46px] px-5 text-xs font-black"
                  >
                    {lang === 'ko' ? '닉네임 & 8직업 선택하기' : 'Open Setup'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 xl:grid-cols-[340px_1fr] xl:items-start">
                  {/* Left (or Top on < xl): Points Banner + 3-Choice Skill Cards */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-3 py-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={`dia-tabular rounded-sm px-2 py-0.5 text-xs font-black ${
                            unspentSkills > 0
                              ? 'bg-[#a12f35] text-[#faf7f0]'
                              : 'bg-[#365f4d] text-[#faf7f0]'
                          }`}
                        >
                          {lang === 'ko' ? `남은 포인트: ${unspentSkills}` : `Points Left: ${unspentSkills}`}
                        </span>
                        <span className="font-bold text-[#574b42]">
                          {lang === 'ko' ? state.buildSummary.archetypeKo : state.buildSummary.archetypeEn}
                        </span>
                      </div>
                      {unspentSkills > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPickerNonce((n) => n + 1);
                            setHoveredPickerSkillId(null);
                          }}
                          className="dia-paper-btn flex min-h-[32px] items-center gap-1 px-2.5 text-[11px] font-black"
                        >
                          <Dices size={13} aria-hidden="true" />
                          <span>{lang === 'ko' ? '다른 3개 뽑기' : 'Reroll 3'}</span>
                        </button>
                      )}
                    </div>

                    {lastPickedSkillMsg && (
                      <div className="rounded-sm border border-[#365f4d]/40 bg-[#365f4d]/10 px-3 py-2 text-xs font-black text-[#365f4d]">
                        {lastPickedSkillMsg}
                      </div>
                    )}

                    {unspentSkills > 0 ? (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 xl:grid-cols-1">
                        {skillChoices.map((choice, idx) => {
                          const isRec = idx === 0;
                          const isHovered = hoveredPickerSkillId === choice.skill.id;
                          return (
                            <button
                              key={`${choice.skill.id}-${pickerNonce}`}
                              type="button"
                              onMouseEnter={() => setHoveredPickerSkillId(choice.skill.id)}
                              onFocus={() => setHoveredPickerSkillId(choice.skill.id)}
                              onClick={() => {
                                const ok = investDiaSkill(choice.skill.id);
                                if (ok) {
                                  setLastPickedSkillMsg(
                                    lang === 'ko'
                                      ? `✓ ${choice.skill.nameKo} Lv.${choice.nextRank} 습득! ${
                                          unspentSkills - 1 > 0
                                            ? `남은 포인트 ${unspentSkills - 1}점 — 다음 스킬을 계속 선택하세요.`
                                            : '모든 스킬 포인트 투자를 완료했습니다!'
                                        }`
                                      : `✓ Learned ${choice.skill.nameEn} Lv.${choice.nextRank}!`,
                                  );
                                  setPickerNonce((n) => n + 1);
                                  setHoveredPickerSkillId(null);
                                }
                              }}
                              className={`flex flex-col justify-between rounded-sm border p-2.5 text-left transition active:scale-[0.99] ${
                                isHovered
                                  ? 'border-[#a12f35] bg-[#f8ebe7] ring-1 ring-[#a12f35]/40'
                                  : isRec
                                    ? 'border-[#a12f35] bg-[#f8ebe7]'
                                    : 'border-[#cfc3b5] bg-[#f5eee3] hover:border-[#241c17]'
                              }`}
                            >
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="truncate rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-1.5 py-0.5 text-[10px] font-black text-[#704c24]">
                                    {lang === 'ko' ? choice.treeNameKo : choice.treeNameEn}
                                  </span>
                                  <span className="dia-tabular rounded-sm bg-[#365f4d] px-1.5 py-0.5 text-[10px] font-black text-[#faf7f0]">
                                    Lv.{choice.currentRank}→{choice.nextRank}
                                  </span>
                                </div>

                                {(choice.synergyTagKo || choice.synergyTagEn) && (
                                  <div className="inline-flex items-center gap-1 rounded-sm border border-[#704c24]/45 bg-[#f4d483]/25 px-1.5 py-0.5 text-[10px] font-black text-[#704c24] dia-tabular">
                                    <Sparkles size={10} aria-hidden="true" />
                                    <span>{lang === 'ko' ? choice.synergyTagKo : choice.synergyTagEn}</span>
                                  </div>
                                )}

                                <div className="flex items-center gap-2.5">
                                  <div
                                    className="dia-marble-btn dia-marble-levelup-icon shrink-0"
                                    data-state={choice.currentRank > 0 ? 'invested' : 'available'}
                                  >
                                    <img
                                      src={getDiaSkillIconUrl(choice.skill.id)}
                                      alt=""
                                      decoding="async"
                                      className="dia-d2-stone-tile-img"
                                    />
                                    <span className="dia-rank-plate">{choice.nextRank}</span>
                                  </div>
                                  <div className="min-w-0">
                                    <div className="truncate text-sm font-black text-[#241c17]">
                                      {lang === 'ko' ? choice.skill.nameKo : choice.skill.nameEn}
                                    </div>
                                    <div className="truncate text-[10px] font-bold text-[#574b42]">
                                      {lang === 'ko' ? choice.skill.nameEn : choice.skill.nameKo} · Req Lv.{choice.skill.reqLevel}
                                    </div>
                                  </div>
                                </div>

                                <p className="text-[11px] font-semibold leading-snug text-[#574b42]">
                                  {lang === 'ko' ? choice.skill.summaryKo : choice.skill.summaryEn}
                                </p>
                              </div>

                              <div className="mt-1.5 border-t border-[#ded3c7] pt-1.5">
                                <div className="text-[11px] font-black text-[#a12f35] dia-tabular">
                                  {lang === 'ko' ? choice.effectKo : choice.effectEn}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="dia-paper-inset flex flex-col items-center gap-2 rounded-sm p-5 text-center">
                        <Check size={24} color="#365f4d" aria-hidden="true" />
                        <div className="text-sm font-black text-[#241c17]">
                          {lang === 'ko'
                            ? '보유한 스킬 포인트를 모두 투자했습니다!'
                            : 'All skill points have been invested!'}
                        </div>
                        <p className="text-xs text-[#574b42]">
                          {lang === 'ko'
                            ? '레벨업할 때마다 스킬 포인트 +1이 지급되며, 타워 모드에서도 선택한 직업 스킬이 직접 발동합니다.'
                            : 'You gain +1 skill point each level-up, and all learned skills fire in Tower mode.'}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Right (or Collapsible on Mobile Simple Mode): Live Skill Tree */}
                  <div className="space-y-2">
                    <div className="flex justify-end xl:hidden">
                      <button
                        type="button"
                        onClick={() => setShowMobilePickerTree((v) => !v)}
                        className="dia-paper-btn min-h-[40px] px-3 text-xs font-black"
                      >
                        {showMobilePickerTree
                          ? lang === 'ko'
                            ? '▲ 스킬트리 접기'
                            : '▲ Hide Skill Tree'
                          : lang === 'ko'
                            ? '▼ 전체 스킬트리 함께 보기'
                            : '▼ Show Full Skill Tree'}
                      </button>
                    </div>
                    <div
                      data-testid="dia-skill-picker-tree"
                      className={`dia-d2-window rounded-sm p-2.5 sm:p-3 ${
                        showMobilePickerTree ? 'block' : 'hidden xl:block'
                      }`}
                    >
                      <DiaSkillTreePanel
                        profile={state.profile}
                        buildSummary={state.buildSummary}
                        allSkills={state.derived.allSkills}
                        lang={lang}
                        offeredSkillIds={unspentSkills > 0 ? skillChoices.map((c) => c.skill.id) : []}
                        focusedSkillId={hoveredPickerSkillId || skillChoices[0]?.skill.id || null}
                        compact
                        onOpenClassModal={() => {
                          setActiveWindow(null);
                          openEp4SetupModal(false);
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div
              className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#ded3c7] bg-[#f5eee3] px-3 sm:px-4 py-2.5"
              style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}
            >
              <button
                type="button"
                onClick={() => setActiveWindow('skills')}
                className="dia-paper-btn flex min-h-[42px] items-center gap-1.5 px-3.5 text-xs font-black"
              >
                <GitBranch size={14} color="#a12f35" aria-hidden="true" />
                <span>{lang === 'ko' ? '전체 화면 스킬트리창' : 'Full-Screen Skill Tree'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveWindow(null)}
                className="dia-crimson-btn min-h-[42px] px-5 text-xs font-black"
              >
                {lang === 'ko' ? '완료 / 닫기' : 'Done'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
       * MODAL 3: Full Diablo 2 Carved-Stone Skill Tree Window (스킬트리창)
       * Accessible via Hamburger Menu "스킬트리창" or Skill Picker button
       * =================================================================== */}
      {activeWindow === 'skills' && (
        <div
          className="pointer-events-auto fixed inset-0 z-[72] flex h-[100dvh] items-center justify-center bg-[#241c17]/60 p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ko' ? '디아블로2 스킬트리창' : 'Diablo 2 Skill Tree'}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setAssignTargetSlot(null);
              setActiveWindow(null);
            }
          }}
        >
          <div className="dia-d2-window flex max-h-[86dvh] sm:max-h-[90dvh] w-full max-w-6xl flex-col overflow-hidden rounded-sm">
            <div className="dia-d2-header flex shrink-0 items-center justify-between px-3 py-2.5 sm:px-4 sm:py-3">
              <div className="flex items-center gap-2.5">
                {cls ? (
                  <DiaClassEmblem classId={cls.id} size={32} active />
                ) : (
                  <Swords size={20} color="#a12f35" aria-hidden="true" />
                )}
                <div>
                  <div className="text-[10px] font-black uppercase tracking-[0.16em] text-[#704c24]">
                    SANCTUARY GRIMOIRE · SKILL TREE
                  </div>
                  <h2 className="text-sm sm:text-base font-black text-[#241c17]">
                    {cls
                      ? lang === 'ko'
                        ? `${cls.nameKo} 스킬트리 (${cls.nameEn})`
                        : `${cls.nameEn} Skill Tree`
                      : lang === 'ko'
                        ? '직업 스킬트리'
                        : 'Class Skill Tree'}
                  </h2>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {unspentSkills > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAssignTargetSlot(null);
                      setActiveWindow('skill_picker');
                    }}
                    className="dia-crimson-btn min-h-[40px] rounded-sm px-3 text-xs font-black"
                  >
                    {lang === 'ko' ? '3택 간편 선택' : '3-Choice Picker'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAssignTargetSlot(null);
                    setActiveWindow(null);
                  }}
                  aria-label={lang === 'ko' ? '닫기 (Esc)' : 'Close (Esc)'}
                  className="dia-paper-btn flex h-10 w-10 items-center justify-center"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-4">
              <DiaSkillTreePanel
                profile={state.profile}
                buildSummary={state.buildSummary}
                allSkills={state.derived.allSkills}
                lang={lang}
                assignSlotIndex={assignTargetSlot}
                onAssignSlotChange={(slot) => setAssignTargetSlot(slot)}
                onSkillAssigned={() => {
                  setAssignTargetSlot(null);
                  setActiveWindow(null);
                }}
                onOpenClassModal={() => {
                  setAssignTargetSlot(null);
                  setActiveWindow(null);
                  openEp4SetupModal(false);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
       * MODAL 4: Character Sheet (Left) + 10-Slot Inventory (Right) Split View
       * Styled per docs/Design.md
       * =================================================================== */}
      {activeWindow === 'sheet' && (
        <div
          className="pointer-events-auto fixed inset-0 z-[70] flex h-[100dvh] items-center justify-center bg-[#241c17]/55 p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ko' ? '캐릭터 및 인벤토리 창' : 'Character & Inventory'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveWindow(null);
          }}
        >
          <div className="dia-paper-panel flex max-h-[86dvh] sm:max-h-[90dvh] w-full max-w-6xl flex-col overflow-hidden rounded-sm">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#ded3c7] px-3 py-2.5 sm:px-4">
              <div className="flex items-center gap-2">
                <Shield size={18} color="#a12f35" aria-hidden="true" />
                <h2 className="text-sm sm:text-base font-black text-[#241c17]">
                  {lang === 'ko'
                    ? '캐릭터 스탯 · 장비 & 가방'
                    : 'Character Stats · Gear & Bag'}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <div
                  className="inline-flex rounded-sm border border-[#cfc3b5] bg-[#f5eee3] p-0.5"
                  role="group"
                  aria-label={lang === 'ko' ? '화면 복잡도 전환' : 'UI Complexity Mode'}
                >
                  <button
                    type="button"
                    aria-pressed={state.uiMode === 'simple'}
                    onClick={() => setDiaUiMode('simple')}
                    className={`min-h-[34px] rounded-sm px-2.5 text-[11px] font-black transition ${
                      state.uiMode === 'simple'
                        ? 'bg-[#a12f35] text-[#faf7f0]'
                        : 'text-[#574b42] hover:text-[#241c17]'
                    }`}
                  >
                    {lang === 'ko' ? '간편' : 'Simple'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={state.uiMode === 'veteran'}
                    onClick={() => setDiaUiMode('veteran')}
                    className={`min-h-[34px] rounded-sm px-2.5 text-[11px] font-black transition ${
                      state.uiMode === 'veteran'
                        ? 'bg-[#241c17] text-[#faf7f0]'
                        : 'text-[#574b42] hover:text-[#241c17]'
                    }`}
                  >
                    {lang === 'ko' ? '전문가' : 'Expert'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveWindow(null)}
                  aria-label={lang === 'ko' ? '닫기 (Esc)' : 'Close (Esc)'}
                  className="dia-paper-btn flex h-10 w-10 items-center justify-center"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Mobile Top Tab Switcher */}
            <div className="grid shrink-0 grid-cols-3 gap-1 border-b border-[#ded3c7] bg-[#f5eee3] p-2 lg:hidden" role="tablist">
              {(
                [
                  { id: 'character', ko: '캐릭터', en: 'Character' },
                  { id: 'skills', ko: '스킬트리', en: 'Skill Tree' },
                  { id: 'inventory', ko: '장비·가방', en: 'Gear & Bag' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={mobileTab === tab.id}
                  onClick={() => setMobileTab(tab.id)}
                  className={`min-h-[42px] rounded-sm border text-xs font-black ${
                    mobileTab === tab.id
                      ? 'border-[#a12f35] bg-[#a12f35] text-[#faf7f0]'
                      : 'border-[#cfc3b5] bg-[#faf7f0] text-[#574b42]'
                  }`}
                >
                  {lang === 'ko' ? tab.ko : tab.en}
                </button>
              ))}
            </div>

            {/* Desktop Split View */}
            <div className="hidden min-h-0 flex-1 lg:grid lg:grid-cols-[400px_1fr] lg:gap-4 overflow-y-auto overscroll-contain p-4">
              <DiaCharacterPanel
                profile={state.profile}
                derived={state.derived}
                liveGold={state.liveGold}
                lang={lang}
                uiMode={state.uiMode}
                onOpenSanctuary={() => setActiveWindow('sanctuary')}
                onOpenClassModal={() => {
                  setActiveWindow(null);
                  openEp4SetupModal(false);
                }}
              />
              <DiaInventoryPanel
                profile={state.profile}
                derived={state.derived}
                liveGold={state.liveGold}
                initialSubTab={sheetSubTab}
                uiMode={state.uiMode}
                lang={lang}
              />
            </div>

            {/* Mobile Active Tab Content */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-3 lg:hidden">
              {mobileTab === 'character' && (
                <DiaCharacterPanel
                  profile={state.profile}
                  derived={state.derived}
                  liveGold={state.liveGold}
                  lang={lang}
                  uiMode={state.uiMode}
                  onOpenSanctuary={() => setActiveWindow('sanctuary')}
                  onOpenClassModal={() => {
                    setActiveWindow(null);
                    openEp4SetupModal(false);
                  }}
                />
              )}
              {mobileTab === 'skills' && (
                <div className="dia-d2-window rounded-sm p-2.5">
                  <DiaSkillTreePanel
                    profile={state.profile}
                    buildSummary={state.buildSummary}
                    allSkills={state.derived.allSkills}
                    lang={lang}
                    onOpenClassModal={() => {
                      setActiveWindow(null);
                      openEp4SetupModal(false);
                    }}
                  />
                </div>
              )}
              {mobileTab === 'inventory' && (
                <DiaInventoryPanel
                  profile={state.profile}
                  derived={state.derived}
                  liveGold={state.liveGold}
                  initialSubTab={sheetSubTab}
                  uiMode={state.uiMode}
                  lang={lang}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
       * MODAL 5: Class Change Sanctuary (Shortcut J / Elwin Village / Char Sheet)
       * Styled per docs/Design.md
       * =================================================================== */}
      {activeWindow === 'sanctuary' && (
        <div
          className="pointer-events-auto fixed inset-0 z-[72] flex h-[100dvh] items-center justify-center bg-[#241c17]/55 p-2 sm:p-3"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dia-sanctuary-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSanctuaryConfirm(null);
              setActiveWindow(null);
            }
          }}
        >
          <div className="dia-paper-panel flex max-h-[86dvh] sm:max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-sm">
            <div className="flex shrink-0 items-center justify-between border-b border-[#ded3c7] px-3 py-2.5 sm:px-4 sm:py-3">
              <div className="flex items-center gap-2">
                <RefreshCw size={18} color="#365f4d" aria-hidden="true" />
                <div>
                  <h2 id="dia-sanctuary-title" className="text-base font-black text-[#241c17]">
                    {lang === 'ko' ? '전직성소 (Class Change Sanctuary)' : 'Class Change Sanctuary'}
                  </h2>
                  <p className="text-xs text-[#574b42]">
                    {lang === 'ko'
                      ? '레벨·골드·장비·소지품·진행도는 100% 보존되며 투자한 포인트만 전액 환급됩니다.'
                      : 'Level, gold, equipment, bag, and story progress are 100% preserved.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSanctuaryConfirm(null);
                  setActiveWindow(null);
                }}
                aria-label={lang === 'ko' ? '닫기 (Esc)' : 'Close (Esc)'}
                className="dia-paper-btn flex h-10 w-10 items-center justify-center"
              >
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-4 space-y-4">
              {/* Option A: Stats-Only Reset */}
              <div className="dia-paper-inset rounded-sm p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-black text-[#241c17]">
                      {lang === 'ko' ? '1. 스탯만 초기화' : '1. Reset Stats Only'}
                    </div>
                    <p className="mt-0.5 text-xs text-[#574b42]">
                      {lang === 'ko'
                        ? '현재 직업과 스킬 트리는 그대로 유지하고 힘·민첩·활력·마력에 투자한 스탯 포인트만 전액 환급합니다.'
                        : 'Keep current class and skills. Refund all invested STR/DEX/VIT/ENE points.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSanctuaryConfirm({ mode: 'stats' })}
                    className="dia-paper-btn min-h-[44px] px-4 text-xs font-black"
                  >
                    {lang === 'ko' ? '스탯 초기화 진행' : 'Reset Stats'}
                  </button>
                </div>
              </div>

              {/* Option B: Full Class Change & Reset */}
              <div className="dia-paper-inset rounded-sm p-3.5 space-y-3">
                <div>
                  <div className="text-sm font-black text-[#241c17]">
                    {lang === 'ko'
                      ? '2. 직업 변경 및 전체 초기화 (스킬 + 스탯 전액 환급)'
                      : '2. Change Class & Full Reset (Refund All Skills + Stats)'}
                  </div>
                  <p className="mt-0.5 text-xs text-[#574b42]">
                    {lang === 'ko'
                      ? '8개 직업 중 새로운 직업을 선택하고 투자한 스킬·스탯 포인트를 100% 환급받습니다.'
                      : 'Pick any of the 8 classes and receive a 100% refund of all skill and stat points.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DIA_CLASSES.map((c) => {
                    const active = sanctuaryTargetClass === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSanctuaryTargetClass(c.id)}
                        className={`flex items-center gap-2 rounded-sm border px-2.5 py-2 text-left text-xs font-black transition ${
                          active
                            ? 'border-[#a12f35] bg-[#f8ebe7] text-[#a12f35]'
                            : 'border-[#cfc3b5] bg-[#faf7f0] text-[#241c17] hover:border-[#95877a]'
                        }`}
                      >
                        <DiaClassEmblem classId={c.id} size={26} active={active} />
                        <span className="truncate">{lang === 'ko' ? c.nameKo : c.nameEn}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setSanctuaryConfirm({ mode: 'class', targetClassId: sanctuaryTargetClass })
                    }
                    className="dia-crimson-btn min-h-[44px] px-4 text-xs font-black"
                  >
                    {lang === 'ko'
                      ? `${DIA_CLASS_MAP[sanctuaryTargetClass].nameKo}(으)로 전직 및 전체 초기화`
                      : `Change to ${DIA_CLASS_MAP[sanctuaryTargetClass].nameEn} & Full Reset`}
                  </button>
                </div>
              </div>

              {/* 2-Step Confirmation Box */}
              {sanctuaryConfirm && (
                <div
                  role="alertdialog"
                  aria-modal="false"
                  className="rounded-sm border border-[#a12f35] bg-[#f8ebe7] p-3.5"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle size={18} color="#a12f35" className="mt-0.5 shrink-0" aria-hidden="true" />
                    <div className="flex-1">
                      <div className="text-sm font-black text-[#a12f35]">
                        {sanctuaryConfirm.mode === 'stats'
                          ? lang === 'ko'
                            ? '스탯 포인트를 전액 환급하시겠습니까?'
                            : 'Confirm Stat Points Reset?'
                          : lang === 'ko'
                            ? `${DIA_CLASS_MAP[sanctuaryConfirm.targetClassId].nameKo}(으)로 전직하고 스킬·스탯을 초기화하시겠습니까?`
                            : `Confirm Class Change to ${DIA_CLASS_MAP[sanctuaryConfirm.targetClassId].nameEn}?`}
                      </div>
                      <p className="mt-1 text-xs text-[#574b42]">
                        {lang === 'ko'
                          ? '레벨, 골드, 장비, 소지품, 진행도는 100% 유지됩니다. 요구 스탯 미달 장비는 안전하게 가방으로 이동합니다.'
                          : 'Level, gold, gear, bag, and progress stay intact. Items with unmet stat requirements safely move to your bag.'}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (sanctuaryConfirm.mode === 'stats') {
                              respecStatsOnly();
                            } else {
                              respecClassAndFullReset(sanctuaryConfirm.targetClassId);
                            }
                            setSanctuaryConfirm(null);
                          }}
                          className="dia-crimson-btn min-h-[42px] px-4 text-xs font-black"
                        >
                          {lang === 'ko' ? '확인 (실행)' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSanctuaryConfirm(null)}
                          className="dia-paper-btn min-h-[42px] px-4 text-xs font-black"
                        >
                          {lang === 'ko' ? '취소' : 'Cancel'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {state.announcement && (
                <div className="rounded-sm border border-[#365f4d]/45 bg-[#365f4d]/10 px-3 py-2 text-xs font-black text-[#365f4d]">
                  {state.announcement}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
