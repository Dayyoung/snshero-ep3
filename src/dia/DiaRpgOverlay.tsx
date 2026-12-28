import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  Check,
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
import { getActiveDiaEngine, handleDiaSlashCommand } from './diaEngineBridge';
import { getDiaTestItemCatalog } from './diaDropEngine';
import {
  autoInvestRecommendedDiaSkills,
  autoInvestRecommendedDiaStats,
  closeDiaTestCatalogModal,
  closeEp4SetupModal,
  completeEp4Setup,
  getDiaRpgState,
  openEp4SetupModal,
  pickDiaSkillChoices,
  respecClassAndFullReset,
  respecStatsOnly,
  selectDiaBuildAndAutoInvest,
  subscribeDiaRpg,
  type DiaRuntimeUiState,
} from './diaRpgState';
import {
  getDiaBuildPresetById,
  getDiaBuildPresetsForClass,
} from './diaBuildPresets';
import { DiaClassSelectStage } from './DiaClassSelectStage';
import { DiaClassEmblem } from './DiaSkillIcons';
import { DiaSkillTreePanel } from './DiaSkillTreePanel';
import { getDiaClassPortraitUrl, getDiaSkillIconUrl } from './diaSkillSpriteMap';
import {
  DiaCharacterPanel,
  DiaInventoryPanel,
  type DiaInvSubTab,
} from './DiaCharacterAndInventory';
import { DiaLootToastStack } from './DiaLootToastStack';

type ActiveWindow = null | 'char' | 'inventory' | 'skill_picker' | 'skills' | 'sanctuary';
type SanctuaryConfirm =
  | null
  | { mode: 'stats' }
  | { mode: 'class'; targetClassId: DiaClassId; targetBuildId: string };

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
  const [sheetSubTab, setSheetSubTab] = useState<DiaInvSubTab>('gear');
  const [skillAutoSeconds, setSkillAutoSeconds] = useState<number | null>(null);
  const prevUnspentSkillsRef = useRef<number>(state.profile.unspentSkillPoints);
  const [statAutoSeconds, setStatAutoSeconds] = useState<number | null>(null);
  const prevUnspentStatsRef = useRef<number>(state.profile.unspentStatPoints);
  const [testCatTab, setTestCatTab] = useState<'all' | 'unique' | 'set' | 'runeword'>('all');
  const [testCatQuery, setTestCatQuery] = useState<string>('');
  const testCatalogRows = useMemo(
    () => (state.testCatalogModalOpen ? getDiaTestItemCatalog() : []),
    [state.testCatalogModalOpen],
  );
  const filteredTestCatalogRows = useMemo(() => {
    if (!testCatalogRows.length) return [];
    const q = testCatQuery.trim().toLowerCase();
    return testCatalogRows.filter((row) => {
      if (testCatTab !== 'all' && row.category !== testCatTab) return false;
      if (!q) return true;
      return (
        String(row.numId) === q ||
        `#${row.numId}` === q ||
        row.strId.toLowerCase().includes(q) ||
        row.nameKo.toLowerCase().includes(q) ||
        row.nameEn.toLowerCase().includes(q)
      );
    });
  }, [testCatalogRows, testCatTab, testCatQuery]);

  const isAutoPlayEnabled = (): boolean => Boolean(getActiveDiaEngine()?.autoPlay);

  const transitionAfterSkillsInvested = () => {
    const fresh = getDiaRpgState();
    setSkillAutoSeconds(null);
    setAssignTargetSlot(null);
    if (
      fresh.profile.unspentStatPoints > 0 &&
      fresh.profile.classId &&
      fresh.profile.ep4SetupCompleted &&
      !fresh.showEp4Modal &&
      !getActiveDiaEngine()?.arenaSuspended
    ) {
      setActiveWindow('char');
      setStatAutoSeconds((prev) =>
        isAutoPlayEnabled() ? (prev === null ? 5 : prev) : null,
      );
    } else {
      setActiveWindow(null);
    }
  };

  // Diablo II Campfire Character Select (Nickname + 8-Class Lineup + 3-Build Preset)
  const [ep4Nickname, setEp4Nickname] = useState<string>(
    state.profile.nickname || (state.lang === 'ko' ? '카단' : 'Kadan'),
  );
  const [ep4ClassId, setEp4ClassId] = useState<DiaClassId>(state.profile.classId || 'paladin');
  const [ep4BuildId, setEp4BuildId] = useState<string>(
    () =>
      getDiaBuildPresetById(state.profile.classId || 'paladin', state.profile.activeBuildId)?.id ||
      'pal_hammerdin',
  );

  const [lastPickedSkillMsg, setLastPickedSkillMsg] = useState<string>('');

  // Class Change Sanctuary local state
  const [sanctuaryTargetClass, setSanctuaryTargetClass] = useState<DiaClassId>(
    state.profile.classId || 'paladin',
  );
  const [sanctuaryTargetBuildId, setSanctuaryTargetBuildId] = useState<string>(
    () =>
      getDiaBuildPresetById(state.profile.classId || 'paladin', state.profile.activeBuildId)?.id ||
      'pal_hammerdin',
  );
  const [sanctuaryConfirm, setSanctuaryConfirm] = useState<SanctuaryConfirm>(null);

  useEffect(() => {
    const presets = getDiaBuildPresetsForClass(ep4ClassId);
    if (presets[0] && !presets.some((b) => b.id === ep4BuildId)) {
      setEp4BuildId(presets[0].id);
    }
  }, [ep4ClassId, ep4BuildId]);

  useEffect(() => {
    const presets = getDiaBuildPresetsForClass(sanctuaryTargetClass);
    if (presets[0] && !presets.some((b) => b.id === sanctuaryTargetBuildId)) {
      setSanctuaryTargetBuildId(presets[0].id);
    }
  }, [sanctuaryTargetClass, sanctuaryTargetBuildId]);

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
      setSkillAutoSeconds(null);
      setStatAutoSeconds(null);
    };
    const onOpenSkillTree = (e: Event) => {
      const custom = e as CustomEvent<{ slotIndex?: 0 | 1 | 2 | 3 | null }>;
      const slot = custom.detail?.slotIndex;
      setAssignTargetSlot(slot === 0 || slot === 1 || slot === 2 || slot === 3 ? slot : null);
      setActiveWindow('skills');
    };
    const onLevelUpSkillTree = () => {
      const fresh = getDiaRpgState();
      if (
        fresh.profile.unspentSkillPoints > 0 &&
        fresh.profile.classId &&
        fresh.profile.ep4SetupCompleted &&
        !fresh.showEp4Modal &&
        !getActiveDiaEngine()?.arenaSuspended
      ) {
        setAssignTargetSlot(null);
        setActiveWindow('skill_picker');
        setSkillAutoSeconds((prev) =>
          isAutoPlayEnabled() ? (prev === null ? 5 : prev) : null,
        );
      }
    };
    const onOpenSanctuary = () => {
      setActiveWindow('sanctuary');
    };
    const onOpenInventory = (e: Event) => {
      const custom = e as CustomEvent<{ subTab?: 'gear' | 'gems' | 'potions' }>;
      setSheetSubTab(custom.detail?.subTab || 'gear');
      setActiveWindow('inventory');
    };
    window.addEventListener('snshero:quest-save-cleared', onCleared);
    window.addEventListener('snshero:open-dia-skill-tree', onOpenSkillTree);
    window.addEventListener('snshero:dia-levelup-skill-tree', onLevelUpSkillTree);
    window.addEventListener('snshero:dia-open-sanctuary', onOpenSanctuary);
    window.addEventListener('snshero:open-dia-inventory', onOpenInventory);
    return () => {
      unsub();
      window.removeEventListener('snshero:quest-save-cleared', onCleared);
      window.removeEventListener('snshero:open-dia-skill-tree', onOpenSkillTree);
      window.removeEventListener('snshero:dia-levelup-skill-tree', onLevelUpSkillTree);
      window.removeEventListener('snshero:dia-open-sanctuary', onOpenSanctuary);
      window.removeEventListener('snshero:open-dia-inventory', onOpenInventory);
    };
  }, []);

  // Auto-open Skill Tree with 5s countdown whenever unspent skill points increase
  useEffect(() => {
    const curPts = state.profile.unspentSkillPoints;
    const prevPts = prevUnspentSkillsRef.current;
    prevUnspentSkillsRef.current = curPts;

    if (
      curPts > prevPts &&
      state.profile.classId &&
      state.profile.ep4SetupCompleted &&
      !state.showEp4Modal &&
      !getActiveDiaEngine()?.arenaSuspended
    ) {
      setAssignTargetSlot(null);
      setActiveWindow('skill_picker');
      setSkillAutoSeconds((prev) =>
        isAutoPlayEnabled() ? (prev === null ? 5 : prev) : null,
      );
    } else if ((activeWindow === 'skills' || activeWindow === 'skill_picker') && curPts < prevPts) {
      if (curPts === 0 && prevPts > 0) {
        transitionAfterSkillsInvested();
      } else {
        // User manually invested a point while Skill Tree still has points -> cancel countdown
        setSkillAutoSeconds(null);
      }
    }
  }, [
    state.profile.unspentSkillPoints,
    state.profile.classId,
    state.profile.ep4SetupCompleted,
    state.showEp4Modal,
    activeWindow,
  ]);

  useEffect(() => {
    if (
      (activeWindow !== 'skills' && activeWindow !== 'skill_picker') ||
      state.profile.unspentSkillPoints <= 0 ||
      !isAutoPlayEnabled()
    ) {
      if (skillAutoSeconds !== null) setSkillAutoSeconds(null);
      return;
    }
    if (skillAutoSeconds === null) return;
    if (skillAutoSeconds <= 0) {
      autoInvestRecommendedDiaSkills();
      transitionAfterSkillsInvested();
      return;
    }
    const timer = window.setTimeout(() => {
      setSkillAutoSeconds((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [activeWindow, skillAutoSeconds, state.profile.unspentSkillPoints]);

  // Cancel 5s stat auto-allocation if user manually spends stats inside Character Stats modal
  useEffect(() => {
    const curStats = state.profile.unspentStatPoints;
    const prevStats = prevUnspentStatsRef.current;
    prevUnspentStatsRef.current = curStats;
    if (activeWindow === 'char' && curStats < prevStats) {
      setStatAutoSeconds(null);
    }
  }, [state.profile.unspentStatPoints, activeWindow]);

  // 5s countdown inside Character Stats modal -> auto-allocate recommended stats ONLY when AUTO mode is active
  useEffect(() => {
    if (
      activeWindow !== 'char' ||
      state.profile.unspentStatPoints <= 0 ||
      !isAutoPlayEnabled()
    ) {
      if (statAutoSeconds !== null) setStatAutoSeconds(null);
      return;
    }
    if (statAutoSeconds === null) return;
    if (statAutoSeconds <= 0) {
      autoInvestRecommendedDiaStats();
      setStatAutoSeconds(null);
      setActiveWindow(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setStatAutoSeconds((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [activeWindow, statAutoSeconds, state.profile.unspentStatPoints]);

  // Preload all 8 lightweight class master portraits once so Class Altar / Campfire never flashes blank squares
  useEffect(() => {
    if (typeof Image === 'undefined') return;
    const imgs: HTMLImageElement[] = [];
    for (const c of DIA_CLASSES) {
      const im = new Image();
      im.decoding = 'async';
      im.src = getDiaClassPortraitUrl(c.id);
      imgs.push(im);
    }
    return () => {
      imgs.length = 0;
    };
  }, []);

  // Close active Diablo II modal on Escape (nested confirm/picker first)
  useEffect(() => {
    if (!activeWindow && !sanctuaryConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const el = document.activeElement as HTMLElement | null;
      if (el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable)) return;
      if (sanctuaryConfirm) {
        setSanctuaryConfirm(null);
      } else if (activeWindow === 'skill_picker') {
        setActiveWindow(null);
      } else if (activeWindow) {
        setActiveWindow(null);
        setAssignTargetSlot(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeWindow, sanctuaryConfirm]);

  useEffect(() => {
    if (state.showEp4Modal) {
      setEp4Nickname(state.profile.nickname || (state.lang === 'ko' ? '카단' : 'Kadan'));
      setEp4ClassId(state.profile.classId || 'paladin');
    }
    if (typeof window !== 'undefined') {
      (window as any).__DIA_EP4_MODAL_OPEN__ = Boolean(state.showEp4Modal);
      window.dispatchEvent(
        new CustomEvent('snshero:dia-ep4-modal-changed', {
          detail: { open: Boolean(state.showEp4Modal) },
        }),
      );
    }
    getActiveDiaEngine()?.setUiOverlayPaused?.(Boolean(state.showEp4Modal));
  }, [state.showEp4Modal, state.profile.nickname, state.profile.classId, state.lang]);

  useEffect(() => {
    if (activeWindow === 'sanctuary') {
      const targetCls = state.profile.classId || 'paladin';
      setSanctuaryTargetClass(targetCls);
      setSanctuaryTargetBuildId(
        getDiaBuildPresetById(targetCls, state.profile.activeBuildId)?.id ||
          getDiaBuildPresetsForClass(targetCls)[0]?.id ||
          'pal_hammerdin',
      );
      setSanctuaryConfirm(null);
    }
    if (activeWindow === 'skill_picker') {
      setLastPickedSkillMsg('');
    }
  }, [activeWindow, state.profile.classId, state.profile.activeBuildId]);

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

      const cs = window.getComputedStyle(menuNav);
      if (cs.display !== 'flex' && cs.display !== 'grid') {
        menuNav.style.display = 'flex';
        menuNav.style.flexDirection = 'column';
      }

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
      const extrasOpen = menuNav.getAttribute('data-dia-extras-open') === '1';

      // Reorder & group React-owned menu buttons via CSS order/display without reparenting DOM nodes
      const setChildStyle = (
        selector: string,
        order: string,
        opts?: { display?: string; indent?: boolean },
      ) => {
        const el = menuNav.querySelector(selector) as HTMLElement | null;
        if (!el) return;
        el.style.order = order;
        if (opts?.display !== undefined) {
          el.style.display = opts.display;
        }
        if (opts?.indent) {
          el.style.marginLeft = '10px';
          el.style.width = 'calc(100% - 10px)';
        }
      };

      // Hide legacy Quest inventory button (replaced by D2 Inventory)
      setChildStyle('[data-testid="menu-inventory-btn"]', '99', { display: 'none' });
      // Top section: World Map + D2 Core Group (Inventory, Character Stats, Skill Tree)
      setChildStyle('[data-testid="quest-map-btn"]', '1');
      // Collapsible Extra Contents children (OST Album, Chronicle, Tutorial Replay)
      const subDisplay = extrasOpen ? 'flex' : 'none';
      setChildStyle('[data-testid="menu-ost-album-btn"]', '4', { display: subDisplay, indent: true });
      setChildStyle('[data-testid="quest-relics-btn"]', '5', { display: subDisplay, indent: true });
      setChildStyle('[data-testid="quest-tutorial-help-btn"]', '6', { display: subDisplay, indent: true });
      // Conditional exit buttons
      setChildStyle('[data-testid="menu-exit-tavern-btn"]', '7');
      setChildStyle('[data-testid="menu-exit-library-btn"]', '7');
      // Bottom section: Supply Shop then Settings
      setChildStyle('[data-testid="menu-supply-shop-btn"]', '8');
      setChildStyle('[data-testid="quest-settings-btn"]', '9');

      let container = menuNav.querySelector(
        '[data-testid="dia-menu-rpg-group"]',
      ) as HTMLDivElement | null;

      const renderItemsHtml = () => {
        const isNarrowMobile = typeof window !== 'undefined' && window.innerWidth < 640;
        const chevron = `<span style="color:#95877a;font-size:12px;font-weight:900;">›</span>`;
        const statBadge =
          statPts > 0
            ? `<span style="background:#a12f35;color:#faf7f0;padding:1px 6px;border-radius:3px;font-size:10px;font-weight:900;font-variant-numeric:tabular-nums;">+${statPts}</span>`
            : isNarrowMobile
              ? chevron
              : `<span style="color:#574b42;font-size:10px;font-weight:800;">C</span>`;
        const treeBadge =
          skillPts > 0
            ? `<span style="background:#a12f35;color:#faf7f0;padding:1px 6px;border-radius:3px;font-size:10px;font-weight:900;font-variant-numeric:tabular-nums;">+${skillPts}</span>`
            : isNarrowMobile
              ? chevron
              : `<span style="color:#704c24;font-size:10px;font-weight:800;">T/K</span>`;
        const invBadge = isNarrowMobile
          ? chevron
          : `<span style="color:#574b42;font-size:10px;font-weight:800;">I</span>`;
        const sancBadge = isNarrowMobile
          ? chevron
          : `<span style="color:#365f4d;font-size:10px;font-weight:800;">J</span>`;

        return `
          <div style="display:flex;align-items:center;justify-content:space-between;padding:4px 8px 2px;font-size:10px;font-weight:900;color:#704c24;letter-spacing:0.04em;">
            <span>${heroName} · ${escapeHtml(classLabel)}</span>
            <span>Lv.${curState.profile.level || 1}</span>
          </div>
          <button type="button" data-dia-action="inventory" data-testid="dia-menu-gear-btn" class="bq-row flex min-h-[44px] w-full items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95">
            <span style="display:flex;align-items:center;gap:6px;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#704c24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"></path><path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"></path><path d="M8 10h8"></path></svg>
              <span>${isKo ? '인벤토리' : 'Inventory'}</span>
            </span>
            ${invBadge}
          </button>
          <button type="button" data-dia-action="char" data-testid="dia-menu-char-btn" class="bq-row flex min-h-[44px] w-full items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95">
            <span style="display:flex;align-items:center;gap:6px;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#241c17" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              <span>${isKo ? '캐릭터 스탯' : 'Character Stats'}</span>
            </span>
            ${statBadge}
          </button>
          <button type="button" data-dia-action="skills" data-testid="dia-menu-skill-tree-btn" class="bq-row flex min-h-[44px] w-full items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95">
            <span style="display:flex;align-items:center;gap:6px;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#a12f35" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="6" y1="3" x2="6" y2="15"></line><circle cx="18" cy="6" r="3"></circle><circle cx="6" cy="18" r="3"></circle><path d="M18 9a9 9 0 0 1-9 9"></path></svg>
              <span>${isKo ? '스킬트리창' : 'Skill Tree'}</span>
            </span>
            ${treeBadge}
          </button>
          <button type="button" data-dia-action="sanctuary" data-testid="dia-menu-sanctuary-btn" class="bq-row flex min-h-[44px] w-full items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95">
            <span style="display:flex;align-items:center;gap:6px;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#365f4d" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"></path><path d="M21 3v5h-5"></path><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"></path><path d="M8 16H3v5"></path></svg>
              <span>${isKo ? '전직 제단 (초기화)' : 'Class Altar (Respec)'}</span>
            </span>
            ${sancBadge}
          </button>
        `;
      };

      const sig = `${isKo ? 'ko' : 'en'}|${typeof window !== 'undefined' && window.innerWidth < 640 ? 'm' : 'd'}|${heroName}|${classLabel}|${curState.profile.level}|${statPts}|${skillPts}`;

      if (!container) {
        container = document.createElement('div');
        container.setAttribute('data-testid', 'dia-menu-rpg-group');
        container.style.cssText =
          'order:2;display:flex;flex-direction:column;gap:4px;padding:6px;margin:2px 0 4px;border:1px solid #cfc3b5;border-radius:4px;background:#f5eee3;';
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
              setActiveWindow('char');
            }
          } else if (action === 'skills') {
            setAssignTargetSlot(null);
            setActiveWindow('skills');
          } else if (action === 'inventory') {
            setSheetSubTab('gear');
            setActiveWindow('inventory');
          } else if (action === 'sanctuary') {
            setActiveWindow('sanctuary');
          }
        });

        menuNav.appendChild(container);
      } else {
        container.style.order = '2';
      }

      if (container.getAttribute('data-dia-sig') !== sig) {
        container.setAttribute('data-dia-sig', sig);
        container.innerHTML = renderItemsHtml();
      }

      // Inject collapsible Extra Contents header button (`부가컨텐츠`)
      let extrasBtn = menuNav.querySelector(
        '[data-testid="dia-menu-extras-btn"]',
      ) as HTMLButtonElement | null;
      if (!extrasBtn) {
        extrasBtn = document.createElement('button');
        extrasBtn.type = 'button';
        extrasBtn.setAttribute('data-testid', 'dia-menu-extras-btn');
        extrasBtn.className =
          'bq-row flex min-h-[44px] w-full items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95';
        extrasBtn.style.order = '3';
        extrasBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const next = menuNav.getAttribute('data-dia-extras-open') !== '1';
          menuNav.setAttribute('data-dia-extras-open', next ? '1' : '0');
          injectDiaHamburgerSubmenu();
        });
        menuNav.appendChild(extrasBtn);
      } else {
        extrasBtn.style.order = '3';
      }
      extrasBtn.setAttribute('aria-expanded', extrasOpen ? 'true' : 'false');
      const extrasSig = `${isKo ? 'ko' : 'en'}|${extrasOpen ? '1' : '0'}`;
      if (extrasBtn.getAttribute('data-dia-extras-sig') !== extrasSig) {
        extrasBtn.setAttribute('data-dia-extras-sig', extrasSig);
        extrasBtn.innerHTML = `
          <span style="display:flex;align-items:center;gap:6px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#574b42" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
            <span>${isKo ? '부가컨텐츠' : 'Extra Contents'}</span>
          </span>
          <span style="color:#574b42;font-size:11px;font-weight:900;">${extrasOpen ? '▾' : '▸'}</span>
        `;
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

  // Global keyboard shortcuts: C (Character Stats), T (Skill Tree), I (Inventory), Escape (Close)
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
      if (e.code === 'KeyC' || key === 'c') {
        e.preventDefault();
        setActiveWindow((prev) => (prev === 'char' ? null : 'char'));
      } else if (e.code === 'KeyI' || key === 'i') {
        e.preventDefault();
        setSheetSubTab('gear');
        setActiveWindow((prev) => (prev === 'inventory' ? null : 'inventory'));
      } else if (e.code === 'KeyT' || key === 't' || e.code === 'KeyK' || key === 'k') {
        e.preventDefault();
        setAssignTargetSlot(null);
        setActiveWindow((prev) => (prev === 'skills' ? null : 'skills'));
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [activeWindow, sanctuaryConfirm, state.showEp4Modal, state.profile.ep4SetupCompleted]);

  const lang = state.lang;
  const cls = state.profile.classId ? DIA_CLASS_MAP[state.profile.classId] : null;
  const unspentSkills = state.profile.unspentSkillPoints;

  // 3 recommended build presets for the active class (used in Quick Build Picker)
  const classBuildPresets = useMemo(
    () => getDiaBuildPresetsForClass(cls?.id),
    [cls?.id],
  );
  const activeBuildPreset = useMemo(
    () => getDiaBuildPresetById(cls?.id, state.profile.activeBuildId),
    [cls?.id, state.profile.activeBuildId],
  );

  return (
    <div className="dia-rpg-root pointer-events-none fixed inset-0 z-[60] select-none">
      {/* Screen-reader live region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {state.announcement}
      </div>

      {/* Tactile Notable Loot Pickup Toast Stack (Bottom-Left Safe Lane) */}
      <DiaLootToastStack lang={state.lang} />



      {/* =====================================================================
       * MODAL 1: Kadan 8-Class Diablo-2 Style Campfire Select Stage
       * Styled strictly per SNSHero Quest UI Design Guide (docs/Design.md)
       * =================================================================== */}
      {state.showEp4Modal && (
        <div
          className="pointer-events-auto fixed inset-0 z-[75] flex h-[100dvh] items-center justify-center bg-[#241c17]/72 p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dia-ep4-modal-title"
        >
          {(() => {
            const selectedCls = DIA_CLASS_MAP[ep4ClassId];
            return (
              <div
                data-testid="dia-campfire-select-modal"
                className="dia-paper-panel relative flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-none font-mono"
              >
                {/* Top SNSHero Paper Header */}
                <div className="flex shrink-0 items-center justify-between border-b border-[#cfc3b5] bg-[#f5eee3] px-3 py-2.5 sm:px-5 sm:py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#faf7f0]">
                      <Sparkles size={16} color="#a12f35" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-bold uppercase tracking-[0.18em] text-[#704c24]">
                        {lang === 'ko'
                          ? '카단 성장 클래스 선택 · 엘윈 모닥불'
                          : 'KADAN CLASS · ELWIN CAMPFIRE'}
                      </p>
                      <h2
                        id="dia-ep4-modal-title"
                        className="truncate text-sm font-black tracking-tight text-[#241c17] sm:text-base"
                      >
                        {lang === 'ko'
                          ? '카단이 성장할 직업을 선택하세요'
                          : 'Choose Kadan’s Evolved Class'}
                      </h2>
                    </div>
                  </div>
                  {state.profile.ep4SetupCompleted && (
                    <button
                      type="button"
                      onClick={closeEp4SetupModal}
                      aria-label={lang === 'ko' ? '닫기' : 'Close'}
                      className="dia-paper-btn flex h-11 w-11 shrink-0 items-center justify-center"
                    >
                      <X size={18} />
                    </button>
                  )}
                </div>

                {/* Middle Live Campfire Stage + 8-Class 3-Head Chibi Selector + 3-Build AI Preset */}
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#faf7f0] p-2.5 sm:p-4 space-y-3">
                  <DiaClassSelectStage
                    lang={lang}
                    selectedClassId={ep4ClassId}
                    onSelectClass={setEp4ClassId}
                  />

                  {/* All Iconic Builds Selector (AI Auto-Skill Allocation) */}
                  {(() => {
                    const ep4Presets = getDiaBuildPresetsForClass(ep4ClassId);
                    return (
                      <div
                        data-testid="dia-campfire-build-selector"
                        className="rounded-sm border border-[#cfc3b5] bg-[#f5eee3] p-2.5 sm:p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-xs font-black text-[#241c17]">
                            {lang === 'ko'
                              ? `${selectedCls.nameKo} 전체 빌드 선택 (${ep4Presets.length}종 · AI 자동 스킬 육성)`
                              : `${selectedCls.nameEn} All Builds (${ep4Presets.length} Builds · AI Auto-Skills)`}
                          </span>
                          <span className="text-[10px] font-bold text-[#704c24]">
                            {lang === 'ko'
                              ? '세부 조정은 햄버거 메뉴 → 스킬트리에서 가능'
                              : 'Fine-tune anytime in Menu → Skill Tree'}
                          </span>
                        </div>
                        <div className="sm:max-h-[40dvh] sm:overflow-y-auto sm:overscroll-contain pr-0.5">
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {ep4Presets.map((preset) => {
                              const active = ep4BuildId === preset.id;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  data-testid={`dia-campfire-build-${preset.id}`}
                                  onClick={() => setEp4BuildId(preset.id)}
                                  className={`flex flex-col gap-1.5 rounded-sm border p-2.5 text-left transition min-h-[44px] ${
                                    active
                                      ? 'border-[#a12f35] bg-[#f8ebe7] ring-1 ring-[#a12f35]/35'
                                      : 'border-[#cfc3b5] bg-[#faf7f0] hover:border-[#241c17]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <img
                                      src={getDiaSkillIconUrl(preset.iconSkillId)}
                                      alt=""
                                      decoding="async"
                                      className="h-8 w-8 shrink-0 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] object-cover"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="truncate text-xs font-black text-[#241c17]">
                                        {lang === 'ko' ? preset.nameKo : preset.nameEn}
                                      </div>
                                      <div className="truncate text-[10px] font-bold text-[#704c24]">
                                        {lang === 'ko' ? preset.tagKo : preset.tagEn}
                                      </div>
                                    </div>
                                  </div>
                                  <p className="text-[11px] leading-snug text-[#574b42]">
                                    {lang === 'ko' ? preset.descKo : preset.descEn}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Bottom SNSHero Control Deck: Selected Kadan Details + Nickname + Start CTA */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    completeEp4Setup(ep4Nickname, ep4ClassId, ep4BuildId);
                    const fresh = getDiaRpgState();
                    prevUnspentSkillsRef.current = fresh.profile.unspentSkillPoints;
                    prevUnspentStatsRef.current = fresh.profile.unspentStatPoints;
                    setAssignTargetSlot(null);
                    setActiveWindow('skill_picker');
                    setSkillAutoSeconds(
                      isAutoPlayEnabled() && fresh.profile.unspentSkillPoints > 0 ? 5 : null,
                    );
                  }}
                  className="shrink-0 border-t border-[#cfc3b5] bg-[#f5eee3] px-3 py-3 sm:px-5 sm:py-3.5"
                  style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    {/* Selected Class Master Portrait, Title, Trees & Stats */}
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div
                        className="dia-class-portrait-frame shrink-0"
                        data-active="true"
                        style={{ width: 58, height: 58, minWidth: 58, minHeight: 58 }}
                      >
                        <img
                          src={getDiaClassPortraitUrl(selectedCls.id)}
                          alt={lang === 'ko' ? selectedCls.nameKo : selectedCls.nameEn}
                          decoding="async"
                          className="dia-class-portrait-img"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-black text-[#241c17]">
                            {lang === 'ko' ? `카단 (${selectedCls.nameKo})` : `Kadan (${selectedCls.nameEn})`}
                          </span>
                          <span className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-1.5 py-0.5 text-[10px] font-bold text-[#704c24]">
                            {lang === 'ko' ? selectedCls.titleKo : selectedCls.titleEn}
                          </span>
                        </div>
                        <p className="hidden text-[10px] font-semibold leading-snug text-[#574b42] sm:block">
                          {selectedCls.trees.map((t) => (lang === 'ko' ? t.nameKo : t.nameEn)).join(' · ')}
                        </p>
                        <div className="dia-tabular flex flex-wrap gap-1.5 text-[10px] font-bold text-[#241c17]">
                          <span className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-1.5 py-0.5">
                            STR {selectedCls.baseStats.str}
                          </span>
                          <span className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-1.5 py-0.5">
                            DEX {selectedCls.baseStats.dex}
                          </span>
                          <span className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-1.5 py-0.5">
                            VIT {selectedCls.baseStats.vit}
                          </span>
                          <span className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-1.5 py-0.5">
                            ENE {selectedCls.baseStats.ene}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Nickname Input + Crimson Primary CTA (44px+ Mobile Targets) */}
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:shrink-0">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="dia-ep4-nickname"
                          className="shrink-0 text-[11px] font-bold text-[#574b42]"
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
                          className="min-h-[44px] w-full rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-3 text-sm font-bold text-[#241c17] placeholder-[#8c7e70] focus:border-[#a12f35] focus:outline-none sm:w-44"
                        />
                      </div>
                      <button
                        type="submit"
                        data-testid="dia-campfire-start-btn"
                        className="dia-crimson-btn min-h-[46px] w-full px-6 text-sm font-black tracking-tight sm:w-auto"
                      >
                        {lang === 'ko'
                          ? `${selectedCls.nameKo} 카단으로 시작`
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
       * MODAL 2: 3-Build Quick Picker (AI Auto-Skill Allocation)
       * =================================================================== */}
      {activeWindow === 'skill_picker' && (
        <div
          className="pointer-events-auto fixed inset-0 z-[72] flex h-[100dvh] items-center justify-center bg-[#241c17]/60 p-2 sm:p-3"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dia-skill-picker-title"
          data-testid="dia-build-quick-picker-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveWindow(null);
          }}
        >
          <div className="dia-paper-panel flex max-h-[90dvh] sm:max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-sm">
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
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-black uppercase tracking-widest text-[#704c24]">
                    {cls
                      ? lang === 'ko'
                        ? `${cls.nameKo} · 전체 빌드 (${classBuildPresets.length}종)`
                        : `${cls.nameEn} · All Builds (${classBuildPresets.length})`
                      : 'DIABLO 2 BUILD CHOICE'}
                  </p>
                  <h2 id="dia-skill-picker-title" className="text-sm sm:text-base font-black text-[#241c17] leading-snug">
                    {lang === 'ko'
                      ? '원하는 빌드를 선택하면 AI가 스킬을 자동 투자합니다'
                      : 'Pick a Build — AI Auto-Invests Skills for You'}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveWindow(null)}
                aria-label={lang === 'ko' ? '닫기 (Esc)' : 'Close (Esc)'}
                className="dia-paper-btn flex h-11 w-11 shrink-0 items-center justify-center"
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
                      ? '먼저 닉네임과 디아블로 II 직업을 선택해야 빌드를 고를 수 있습니다.'
                      : 'Choose your nickname and Diablo II class first.'}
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
                <>
                  {/* Status Banner + Optional AUTO countdown */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-3 py-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`dia-tabular rounded-sm px-2 py-0.5 text-xs font-black ${
                          unspentSkills > 0
                            ? 'bg-[#a12f35] text-[#faf7f0]'
                            : 'bg-[#365f4d] text-[#faf7f0]'
                        }`}
                      >
                        {lang === 'ko' ? `남은 스킬 포인트: ${unspentSkills}` : `Skill Points: ${unspentSkills}`}
                      </span>
                      {activeBuildPreset && (
                        <span className="rounded-sm border border-[#704c24]/40 bg-[#faf7f0] px-2 py-0.5 text-[11px] font-black text-[#704c24]">
                          {lang === 'ko'
                            ? `현재 빌드: ${activeBuildPreset.nameKo}`
                            : `Active: ${activeBuildPreset.nameEn}`}
                        </span>
                      )}
                    </div>
                    {skillAutoSeconds !== null && unspentSkills > 0 && (
                      <span
                        data-testid="dia-build-picker-auto-banner"
                        className="dia-tabular rounded-sm border border-[#365f4d]/45 bg-[#ecfdf3] px-2 py-0.5 text-[11px] font-black text-[#166534]"
                      >
                        {lang === 'ko'
                          ? `AUTO ${skillAutoSeconds}초 후 현재 빌드 자동 투자`
                          : `AUTO investing in ${skillAutoSeconds}s`}
                      </span>
                    )}
                  </div>

                  {lastPickedSkillMsg && (
                    <div className="flex items-center gap-1.5 rounded-sm border border-[#365f4d]/40 bg-[#365f4d]/10 px-3 py-2 text-xs font-black text-[#365f4d]">
                      <svg
                        viewBox="0 0 16 16"
                        width="14"
                        height="14"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="shrink-0"
                        aria-hidden="true"
                      >
                        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                      </svg>
                      <span>{lastPickedSkillMsg}</span>
                    </div>
                  )}

                  {/* All Build Preset Cards */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {classBuildPresets.map((preset) => {
                      const isCurrent = activeBuildPreset?.id === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`dia-build-choice-card-${preset.id}`}
                          onClick={() => {
                            setSkillAutoSeconds(null);
                            const res = selectDiaBuildAndAutoInvest(preset.id, true);
                            const after = getDiaRpgState();
                            if (
                              after.profile.unspentSkillPoints <= 0 &&
                              after.profile.unspentStatPoints > 0
                            ) {
                              transitionAfterSkillsInvested();
                              return;
                            }
                            if (res.spent > 0) {
                              const uniqueNames = Array.from(
                                new Set(lang === 'ko' ? res.investedNamesKo : res.investedNamesEn),
                              )
                                .slice(0, 3)
                                .join(', ');
                              setLastPickedSkillMsg(
                                lang === 'ko'
                                  ? `[${preset.nameKo}] AI 자동 투자 완료 (+${res.spent}P · ${uniqueNames})`
                                  : `[${preset.nameEn}] AI auto-invested +${res.spent}P (${uniqueNames})`,
                              );
                            } else {
                              setLastPickedSkillMsg(
                                lang === 'ko'
                                  ? `[${preset.nameKo}] 빌드 설정 완료! 다음 레벨업부터 AI가 자동 투자합니다.`
                                  : `[${preset.nameEn}] build active! AI will auto-invest on level-up.`,
                              );
                            }
                          }}
                          className={`flex flex-col justify-between rounded-sm border p-3 text-left transition active:scale-[0.99] min-h-[168px] ${
                            isCurrent
                              ? 'border-[#a12f35] bg-[#f8ebe7] ring-1 ring-[#a12f35]/35'
                              : 'border-[#cfc3b5] bg-[#f5eee3] hover:border-[#241c17]'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="truncate rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-1.5 py-0.5 text-[10px] font-black text-[#704c24]">
                                {lang === 'ko' ? preset.tagKo : preset.tagEn}
                              </span>
                              {isCurrent && (
                                <span className="shrink-0 rounded-sm bg-[#a12f35] px-1.5 py-0.5 text-[10px] font-black text-[#faf7f0]">
                                  {lang === 'ko' ? '현재 빌드' : 'Active'}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2.5">
                              <div
                                className="dia-marble-btn dia-marble-levelup-icon shrink-0"
                                data-state={isCurrent ? 'invested' : 'available'}
                              >
                                <img
                                  src={getDiaSkillIconUrl(preset.iconSkillId)}
                                  alt=""
                                  decoding="async"
                                  className="dia-d2-stone-tile-img"
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-black text-[#241c17] leading-tight">
                                  {lang === 'ko' ? preset.nameKo : preset.nameEn}
                                </div>
                                {lang === 'ko' && (
                                  <div className="truncate text-[10px] font-bold text-[#6b6058]">
                                    {preset.nameEn}
                                  </div>
                                )}
                              </div>
                            </div>

                            <p className="text-[11px] font-semibold leading-relaxed text-[#574b42]">
                              {lang === 'ko' ? preset.descKo : preset.descEn}
                            </p>
                          </div>

                          <div className="mt-2.5 border-t border-[#ded3c7] pt-2">
                            <div className={`flex items-center gap-1 text-[11px] font-black ${isCurrent && unspentSkills <= 0 ? 'text-[#365f4d]' : 'text-[#a12f35]'}`}>
                              {unspentSkills > 0 ? (
                                <span>
                                  {lang === 'ko'
                                    ? `터치 시 AI 자동 투자 (+${unspentSkills}P)`
                                    : `Tap to AI Auto-Invest (+${unspentSkills}P)`}
                                </span>
                              ) : isCurrent ? (
                                <>
                                  <svg
                                    viewBox="0 0 16 16"
                                    width="13"
                                    height="13"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="shrink-0"
                                    aria-hidden="true"
                                  >
                                    <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                                  </svg>
                                  <span>
                                    {lang === 'ko'
                                      ? '현재 활성 빌드 · 레벨업 시 AI 자동 투자'
                                      : 'Active Build · AI Auto-Investing'}
                                  </span>
                                </>
                              ) : (
                                <span>
                                  {lang === 'ko'
                                    ? '터치 시 이 빌드로 AI 방향 설정'
                                    : 'Tap to Set as Active AI Build'}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {unspentSkills === 0 && (
                    <div className="dia-paper-inset flex items-center justify-center gap-2 rounded-sm px-3 py-2.5 text-xs font-bold text-[#365f4d]">
                      <Check size={16} aria-hidden="true" />
                      <span>
                        {lang === 'ko'
                          ? '모든 스킬 포인트 투자 완료 · 세부 조정은 햄버거 메뉴의 스킬트리 창에서 가능합니다.'
                          : 'All points invested · Fine-tune anytime in the Skill Tree from the menu.'}
                      </span>
                    </div>
                  )}
                </>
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
                className="dia-paper-btn flex min-h-[44px] items-center gap-1.5 px-3.5 text-xs font-black"
              >
                <GitBranch size={14} color="#a12f35" aria-hidden="true" />
                <span>{lang === 'ko' ? '스킬트리 세부 조정 (수동)' : 'Manual Skill Tree'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveWindow(null)}
                className="dia-crimson-btn min-h-[44px] px-5 text-xs font-black"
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
          data-testid="dia-skill-tree-modal"
          className="pointer-events-auto fixed inset-0 z-[72] flex h-[100dvh] items-center justify-center bg-[#241c17]/60 px-2 pt-[58px] pb-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ko' ? '디아블로 II 스킬트리창' : 'Diablo II Skill Tree'}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setAssignTargetSlot(null);
              setActiveWindow(null);
            }
          }}
        >
          <div className="dia-d2-window flex max-h-full sm:max-h-[90dvh] w-full max-w-6xl flex-col overflow-hidden rounded-sm">
            <div className="dia-d2-header flex shrink-0 items-center justify-between gap-2 px-2.5 py-2 sm:px-4 sm:py-3">
              <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
                {cls ? (
                  <DiaClassEmblem classId={cls.id} size={30} active />
                ) : (
                  <Swords size={18} color="#a12f35" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <div className="hidden text-[10px] font-black uppercase tracking-[0.16em] text-[#704c24] sm:block">
                    SANCTUARY GRIMOIRE · SKILL TREE
                  </div>
                  <h2 className="text-[13px] font-black leading-tight text-[#241c17] sm:text-base">
                    {cls
                      ? lang === 'ko'
                        ? `${cls.nameKo} 스킬트리`
                        : `${cls.nameEn} Skill Tree`
                      : lang === 'ko'
                        ? '직업 스킬트리'
                        : 'Class Skill Tree'}
                  </h2>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                {cls && (
                  <button
                    type="button"
                    data-testid="dia-open-build-picker-btn"
                    onClick={() => {
                      setAssignTargetSlot(null);
                      setActiveWindow('skill_picker');
                    }}
                    className="dia-crimson-btn min-h-[44px] rounded-sm px-2.5 text-[11px] font-black whitespace-nowrap sm:px-3 sm:text-xs"
                  >
                    {lang === 'ko' ? '빌드 선택' : 'Builds'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAssignTargetSlot(null);
                    setActiveWindow(null);
                  }}
                  aria-label={lang === 'ko' ? '닫기 (Esc)' : 'Close (Esc)'}
                  className="dia-paper-btn flex h-11 w-11 shrink-0 items-center justify-center"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-4">
              {skillAutoSeconds !== null && unspentSkills > 0 && (() => {
                const topRec = cls ? pickDiaSkillChoices(state.profile, 1, { effectiveLevel: state.profile.level })[0] : null;
                return (
                  <div
                    data-testid="dia-skill-auto-banner"
                    className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#a12f35]/45 bg-[#faf3e6] px-3 py-2"
                  >
                    <div className="min-w-0 flex-1 text-xs font-black text-[#241c17]">
                      {lang === 'ko'
                        ? `${skillAutoSeconds}초 후 추천 스킬 자동 투자: ${topRec?.skill.nameKo || '추천 빌드'} (직접 선택 시 취소)`
                        : `Auto-investing in ${skillAutoSeconds}s: ${topRec?.skill.nameEn || 'Recommended'} (pick manually to cancel)`}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        autoInvestRecommendedDiaSkills();
                        transitionAfterSkillsInvested();
                      }}
                      className="dia-crimson-btn min-h-[44px] shrink-0 rounded-sm px-3 text-xs font-black"
                    >
                      {lang === 'ko' ? '지금 자동 투자' : 'Auto-Invest Now'}
                    </button>
                  </div>
                );
              })()}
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
       * MODAL 4A: Compact Character Stats Popup
       * Styled per docs/Design.md
       * =================================================================== */}
      {activeWindow === 'char' && (
        <div
          className="pointer-events-auto fixed inset-0 z-[70] flex h-[100dvh] items-center justify-center bg-[#241c17]/72 p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ko' ? '캐릭터 스탯' : 'Character Stats'}
          data-testid="dia-char-stats-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveWindow(null);
          }}
        >
          <div className="dia-paper-panel flex max-h-[86dvh] sm:max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-sm">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#ded3c7] px-3 py-2.5 sm:px-4">
              <div className="flex items-center gap-2">
                <Shield size={18} color="#a12f35" aria-hidden="true" />
                <h2 className="text-sm sm:text-base font-black text-[#241c17]">
                  {lang === 'ko' ? '캐릭터 스탯' : 'Character Stats'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveWindow(null)}
                aria-label={lang === 'ko' ? '닫기 (Esc)' : 'Close (Esc)'}
                className="dia-paper-btn flex h-11 w-11 items-center justify-center"
              >
                <X size={18} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-4">
              {statAutoSeconds !== null && state.profile.unspentStatPoints > 0 && (
                <div
                  data-testid="dia-stat-auto-banner"
                  className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#a12f35]/45 bg-[#faf3e6] px-3 py-2"
                >
                  <div className="min-w-0 flex-1 text-xs font-black text-[#241c17] tabular-nums">
                    {lang === 'ko'
                      ? `${statAutoSeconds}초 후 추천 스탯 자동 분배 (+${state.profile.unspentStatPoints}P, 직접 투자 시 취소)`
                      : `Auto-allocating stats in ${statAutoSeconds}s (+${state.profile.unspentStatPoints}P, pick manually to cancel)`}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      autoInvestRecommendedDiaStats();
                      setStatAutoSeconds(null);
                      setActiveWindow(null);
                    }}
                    className="dia-crimson-btn min-h-[44px] shrink-0 rounded-sm px-3 text-xs font-black"
                  >
                    {lang === 'ko' ? '지금 자동 분배' : 'Auto-Allocate Now'}
                  </button>
                </div>
              )}
              <DiaCharacterPanel
                profile={state.profile}
                derived={state.derived}
                liveGold={state.liveGold}
                lang={lang}
                uiMode="simple"
                onOpenClassModal={() => {
                  setActiveWindow(null);
                  openEp4SetupModal(false);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
       * MODAL 4B: D2 Inventory (Gear / Gems & Runes / Potions Only)
       * Styled per docs/Design.md
       * =================================================================== */}
      {activeWindow === 'inventory' && (
        <div
          className="pointer-events-auto fixed inset-0 z-[70] flex h-[100dvh] items-center justify-center bg-[#241c17]/72 px-2 pt-[58px] pb-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ko' ? '인벤토리' : 'Inventory'}
          data-testid="dia-inventory-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveWindow(null);
          }}
        >
          <div className="dia-paper-panel flex max-h-full sm:max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-sm">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#ded3c7] px-3 py-2.5 sm:px-4">
              <div className="flex items-center gap-2">
                <Backpack size={18} color="#704c24" aria-hidden="true" />
                <h2 className="text-sm sm:text-base font-black text-[#241c17]">
                  {lang === 'ko' ? '인벤토리' : 'Inventory'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveWindow(null)}
                aria-label={lang === 'ko' ? '닫기 (Esc)' : 'Close (Esc)'}
                className="dia-paper-btn flex h-11 w-11 items-center justify-center"
              >
                <X size={18} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-4">
              <DiaInventoryPanel
                profile={state.profile}
                derived={state.derived}
                liveGold={state.liveGold}
                initialSubTab={sheetSubTab}
                uiMode="simple"
                lang={lang}
              />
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
          className="pointer-events-auto fixed inset-0 z-[72] flex h-[100dvh] items-center justify-center bg-[#241c17]/72 p-2 sm:p-3"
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
          <div className="dia-paper-panel flex max-h-[88dvh] sm:max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-sm">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#ded3c7] bg-[#f5eee3] px-3 py-2.5 sm:px-4 sm:py-3">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <RefreshCw size={18} color="#365f4d" className="shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h2 id="dia-sanctuary-title" className="text-sm font-black leading-tight text-[#241c17] sm:text-base">
                    {lang === 'ko' ? '전직 제단 (클래스 · 스탯 · 스킬 초기화)' : 'Class Altar (Respec Class, Stats & Skills)'}
                  </h2>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#574b42] sm:text-xs">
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
                className="dia-paper-btn flex h-11 w-11 shrink-0 items-center justify-center"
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
                        className={`flex min-h-[44px] items-center gap-2 rounded-sm border px-2.5 py-2 text-left text-xs font-black transition ${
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

                {/* All Iconic Builds Selector for Target Class */}
                {(() => {
                  const sanctuaryPresets = getDiaBuildPresetsForClass(sanctuaryTargetClass);
                  return (
                    <div
                      data-testid="dia-sanctuary-build-selector"
                      className="space-y-1.5 pt-1"
                    >
                      <div className="text-[11px] font-black text-[#704c24]">
                        {lang === 'ko'
                          ? `${DIA_CLASS_MAP[sanctuaryTargetClass].nameKo} 자동 육성 빌드 선택 (${sanctuaryPresets.length}종)`
                          : `Choose ${DIA_CLASS_MAP[sanctuaryTargetClass].nameEn} Auto-Build (${sanctuaryPresets.length} Builds)`}
                      </div>
                      <div className="max-h-[38dvh] overflow-y-auto overscroll-contain pr-0.5">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {sanctuaryPresets.map((preset) => {
                            const active = sanctuaryTargetBuildId === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                data-testid={`dia-sanctuary-build-${preset.id}`}
                                onClick={() => setSanctuaryTargetBuildId(preset.id)}
                                className={`flex flex-col gap-1 rounded-sm border p-2.5 text-left transition min-h-[44px] ${
                                  active
                                    ? 'border-[#a12f35] bg-[#f8ebe7] ring-1 ring-[#a12f35]/35'
                                    : 'border-[#cfc3b5] bg-[#faf7f0] hover:border-[#241c17]'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <img
                                    src={getDiaSkillIconUrl(preset.iconSkillId)}
                                    alt=""
                                    decoding="async"
                                    className="h-7 w-7 shrink-0 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] object-cover"
                                  />
                                  <div className="min-w-0">
                                    <div className="truncate text-xs font-black text-[#241c17]">
                                      {lang === 'ko' ? preset.nameKo : preset.nameEn}
                                    </div>
                                    <div className="truncate text-[10px] font-bold text-[#704c24]">
                                      {lang === 'ko' ? preset.tagKo : preset.tagEn}
                                    </div>
                                  </div>
                                </div>
                                <p className="text-[11px] leading-snug text-[#574b42]">
                                  {lang === 'ko' ? preset.descKo : preset.descEn}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setSanctuaryConfirm({
                        mode: 'class',
                        targetClassId: sanctuaryTargetClass,
                        targetBuildId: sanctuaryTargetBuildId,
                      })
                    }
                    className="dia-crimson-btn min-h-[44px] px-4 text-xs font-black"
                  >
                    {lang === 'ko'
                      ? `${DIA_CLASS_MAP[sanctuaryTargetClass].nameKo} · ${
                          getDiaBuildPresetById(sanctuaryTargetClass, sanctuaryTargetBuildId)?.nameKo || ''
                        }(으)로 전직 및 AI 자동 투자`
                      : `Change to ${DIA_CLASS_MAP[sanctuaryTargetClass].nameEn} (${
                          getDiaBuildPresetById(sanctuaryTargetClass, sanctuaryTargetBuildId)?.nameEn || ''
                        })`}
                  </button>
                </div>
              </div>

              {state.announcement && (
                <div className="rounded-sm border border-[#365f4d]/45 bg-[#365f4d]/10 px-3 py-2 text-xs font-black text-[#365f4d]">
                  {state.announcement}
                </div>
              )}
            </div>
          </div>

          {/* Standalone 2-Step Confirmation Popup Modal */}
          {sanctuaryConfirm && (
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="dia-sanctuary-confirm-title"
              data-testid="dia-sanctuary-confirm-modal"
              className="fixed inset-0 z-[10120] flex items-center justify-center bg-black/60 p-3"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setSanctuaryConfirm(null);
                }
              }}
            >
              <div className="dia-paper-panel w-full max-w-md overflow-hidden rounded-sm border border-[#a12f35]">
                <div className="flex items-center justify-between border-b border-[#ded3c7] bg-[#f8ebe7] px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={18} color="#a12f35" className="shrink-0" aria-hidden="true" />
                    <h3 id="dia-sanctuary-confirm-title" className="text-sm font-black text-[#a12f35]">
                      {sanctuaryConfirm.mode === 'stats'
                        ? lang === 'ko'
                          ? '스탯 초기화 확인'
                          : 'Confirm Stat Reset'
                        : lang === 'ko'
                          ? '전직 및 전체 초기화 확인'
                          : 'Confirm Class Change & Reset'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSanctuaryConfirm(null)}
                    aria-label={lang === 'ko' ? '닫기' : 'Close'}
                    className="dia-paper-btn flex h-11 w-11 items-center justify-center"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="space-y-3 p-4">
                  <div className="text-sm font-black text-[#241c17]">
                    {sanctuaryConfirm.mode === 'stats'
                      ? lang === 'ko'
                        ? '투자한 스탯 포인트를 전액 환급하시겠습니까?'
                        : 'Refund all invested stat points?'
                      : lang === 'ko'
                        ? `${DIA_CLASS_MAP[sanctuaryConfirm.targetClassId].nameKo} [${
                            getDiaBuildPresetById(
                              sanctuaryConfirm.targetClassId,
                              sanctuaryConfirm.targetBuildId,
                            )?.nameKo || ''
                          }](으)로 전직하고 AI가 스킬을 자동 투자할까요?`
                        : `Change to ${DIA_CLASS_MAP[sanctuaryConfirm.targetClassId].nameEn} [${
                            getDiaBuildPresetById(
                              sanctuaryConfirm.targetClassId,
                              sanctuaryConfirm.targetBuildId,
                            )?.nameEn || ''
                          }] and auto-invest skills?`}
                  </div>
                  <p className="text-xs leading-relaxed text-[#574b42]">
                    {lang === 'ko'
                      ? '레벨, 골드, 장비, 소지품, 진행도는 100% 유지됩니다. 요구 스탯 미달 장비는 안전하게 가방으로 이동합니다.'
                      : 'Level, gold, gear, bag, and progress stay intact. Items with unmet stat requirements safely move to your bag.'}
                  </p>
                  <div className="flex flex-wrap justify-end gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="dia-sanctuary-confirm-cancel"
                      onClick={() => setSanctuaryConfirm(null)}
                      className="dia-paper-btn min-h-[44px] px-4 text-xs font-black"
                    >
                      {lang === 'ko' ? '취소' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      data-testid="dia-sanctuary-confirm-ok"
                      onClick={() => {
                        if (sanctuaryConfirm.mode === 'stats') {
                          respecStatsOnly();
                        } else {
                          respecClassAndFullReset(
                            sanctuaryConfirm.targetClassId,
                            sanctuaryConfirm.targetBuildId,
                          );
                        }
                        setSanctuaryConfirm(null);
                        const fresh = getDiaRpgState();
                        prevUnspentSkillsRef.current = fresh.profile.unspentSkillPoints;
                        prevUnspentStatsRef.current = fresh.profile.unspentStatPoints;
                        if (fresh.profile.unspentSkillPoints > 0) {
                          setAssignTargetSlot(null);
                          setActiveWindow('skill_picker');
                          setSkillAutoSeconds(isAutoPlayEnabled() ? 5 : null);
                        } else if (fresh.profile.unspentStatPoints > 0) {
                          setActiveWindow('char');
                          setStatAutoSeconds(isAutoPlayEnabled() ? 5 : null);
                        }
                      }}
                      className="dia-crimson-btn min-h-[44px] px-4 text-xs font-black"
                    >
                      {lang === 'ko' ? '확인 (실행)' : 'Confirm'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
       * MODAL 6: /test itemst Catalog Browser (Unique / Set / Runeword IDs)
       * =================================================================== */}
      {state.testCatalogModalOpen && (
        <div
          data-testid="dia-test-catalog-modal"
          className="pointer-events-auto fixed inset-0 z-[78] flex h-[100dvh] items-center justify-center bg-[#241c17]/65 p-2 sm:p-4 font-mono"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ko' ? '테스트 아이템 도감 ID 목록' : 'Test Item Catalog IDs'}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDiaTestCatalogModal();
          }}
        >
          <div className="dia-d2-window flex max-h-[86dvh] sm:max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-none border border-[#574b42]/50 bg-[#fdfcfc]">
            <div className="dia-d2-header flex shrink-0 items-center justify-between gap-2 border-b border-[#ded3c7] bg-[#f5eee3] px-3 py-2.5 sm:px-4">
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase tracking-[0.14em] text-[#704c24]">
                  /test itemst · /test item &lt;id&gt; · /test item all
                </div>
                <h2 className="truncate text-sm sm:text-base font-black text-[#241c17]">
                  {lang === 'ko'
                    ? `전설·세트·룬워드 아이템 ID 목록 (${testCatalogRows.length}종)`
                    : `Unique · Set · Runeword Item IDs (${testCatalogRows.length})`}
                </h2>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  data-testid="dia-test-grant-all-btn"
                  onClick={() => handleDiaSlashCommand('/test item all')}
                  className="dia-crimson-btn min-h-[44px] rounded-sm px-3 text-xs font-black"
                >
                  {lang === 'ko' ? '전체 획득' : 'Get All'}
                </button>
                <button
                  type="button"
                  aria-label={lang === 'ko' ? '닫기' : 'Close'}
                  onClick={() => closeDiaTestCatalogModal()}
                  className="dia-paper-btn flex h-[44px] w-[44px] items-center justify-center rounded-sm"
                >
                  <X size={18} color="#241c17" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-[#e7ddd2] bg-[#faf6f0] px-3 py-2">
              {(['all', 'unique', 'set', 'runeword'] as const).map((tab) => {
                const count =
                  tab === 'all'
                    ? testCatalogRows.length
                    : testCatalogRows.filter((r) => r.category === tab).length;
                const label =
                  tab === 'all'
                    ? lang === 'ko'
                      ? `전체 (${count})`
                      : `All (${count})`
                    : tab === 'unique'
                      ? lang === 'ko'
                        ? `전설 (${count})`
                        : `Unique (${count})`
                      : tab === 'set'
                        ? lang === 'ko'
                          ? `세트 (${count})`
                          : `Set (${count})`
                        : lang === 'ko'
                          ? `룬워드 (${count})`
                          : `Runeword (${count})`;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setTestCatTab(tab)}
                    className={`min-h-[44px] rounded-sm border px-3 text-xs font-black ${
                      testCatTab === tab
                        ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                        : 'border-[#c6b9ab] bg-[#fdfcfc] text-[#3a3028]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
              <input
                type="text"
                value={testCatQuery}
                onChange={(e) => setTestCatQuery(e.target.value)}
                placeholder={lang === 'ko' ? '번호(#30) / 이름 검색...' : 'Filter #ID or name...'}
                className="min-h-[44px] flex-1 min-w-[140px] rounded-sm border border-[#c6b9ab] bg-[#fdfcfc] px-3 text-xs font-bold text-[#241c17]"
              />
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 sm:p-3 space-y-1.5 bg-[#fdfcfc]">
              {filteredTestCatalogRows.map((entry) => {
                const catBadge =
                  entry.category === 'unique'
                    ? { text: lang === 'ko' ? '전설' : 'UNIQUE', cls: 'border-[#9a7325]/60 bg-[#fdf4df] text-[#7c5612]' }
                    : entry.category === 'set'
                      ? { text: lang === 'ko' ? '세트' : 'SET', cls: 'border-[#166534]/50 bg-[#ecfdf3] text-[#166534]' }
                      : { text: lang === 'ko' ? '룬워드' : 'RUNEWORD', cls: 'border-[#a12f35]/50 bg-[#fdf0ed] text-[#9b2c2c]' };
                return (
                  <div
                    key={entry.numId}
                    className="flex items-center justify-between gap-2 border border-[#e7ddd2] bg-[#faf7f2] px-2.5 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-sm border border-[#9c7432] bg-[#efe3ce] px-1.5 py-0.5 text-[11px] font-black text-[#704c24]">
                          #{entry.numId}
                        </span>
                        <span className={`rounded-sm border px-1.5 py-0.5 text-[10px] font-black ${catBadge.cls}`}>
                          {catBadge.text}
                        </span>
                        <span className="truncate text-xs sm:text-sm font-black text-[#241c17]">
                          {lang === 'ko' ? entry.nameKo : entry.nameEn}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[#64574c]">
                        {lang === 'ko' ? `${entry.nameEn} · ` : ''}ID: {entry.strId} · Req Lv.{entry.reqLevel}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`dia-test-get-item-${entry.numId}`}
                      onClick={() => handleDiaSlashCommand(`/test item ${entry.numId}`)}
                      className="min-h-[44px] shrink-0 rounded-sm border border-[#365f4d] bg-[#365f4d] px-3 text-xs font-black text-[#faf7f0] hover:bg-[#2c4f40]"
                    >
                      {lang === 'ko' ? '획득' : 'Get'}
                    </button>
                  </div>
                );
              })}
              {filteredTestCatalogRows.length === 0 && (
                <div className="py-8 text-center text-xs text-[#64574c]">
                  {lang === 'ko' ? '검색 결과 없음' : 'No matching items'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
