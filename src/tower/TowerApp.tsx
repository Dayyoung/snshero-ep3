import React, { useCallback, useEffect, useState } from 'react';
import { towerAudio } from './audio';
import { AutoUpgradeReport, runAutoCampUpgrades } from './autoUpgrade';
import { getChaosFloorDef, getFloorDef } from './data/floors';
import { useTowerLang } from './data/i18n';
import { warmTowerAssetsIdle } from './engine/spriteCache';
import { BattleScreen } from './screens/BattleScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { TitleScreen } from './screens/TitleScreen';
import { loadTowerSave, saveTowerData } from './storage';
import { EquipItem, FloorDef, RunResultSummary, TowerSaveData } from './types';

export interface AutoPitStopState {
  nextNum: number;
  nextIsChaos: boolean;
  isRetry: boolean;
  report: AutoUpgradeReport;
}

function applyRunSummary(prev: TowerSaveData, summary: RunResultSummary, equippedFromLoot: EquipItem[]): TowerSaveData {
  const nextEquipped = { ...prev.equipped };
  const displaced: EquipItem[] = [];
  const equippedUids = new Set(equippedFromLoot.map((i) => i.uid));

  for (const eq of equippedFromLoot) {
    const old = nextEquipped[eq.slot];
    if (old) displaced.push(old);
    nextEquipped[eq.slot] = eq;
  }

  const remainingLoot = summary.itemsDropped.filter((i) => !equippedUids.has(i.uid));
  const nextRunes = { ...prev.runes };
  for (const r of summary.runesDropped) {
    nextRunes[r] = (nextRunes[r] || 0) + 1;
  }

  const clearedFloor =
    summary.victory && !summary.isChaos ? Math.max(prev.highestClearedFloor, summary.floor) : prev.highestClearedFloor;
  const clearedChaosLv = summary.victory && summary.isChaos ? Math.max(1, summary.floor - 18) : 0;
  const legCount = summary.itemsDropped.filter((i) => i.rarity === 'legendary').length;

  return {
    ...prev,
    gold: prev.gold + summary.goldEarned,
    souls: prev.souls + summary.soulsEarned,
    gemDust: prev.gemDust + summary.gemDustEarned,
    highestClearedFloor: clearedFloor,
    selectedFloor:
      summary.victory && !summary.isChaos ? Math.min(18, summary.floor + 1) : prev.selectedFloor,
    chaosUnlocked: prev.chaosUnlocked || clearedFloor >= 12,
    chaosLevel:
      summary.victory && summary.isChaos
        ? Math.min(150, Math.max(prev.chaosLevel, clearedChaosLv + 1))
        : prev.chaosLevel,
    equipped: nextEquipped,
    inventory: [...remainingLoot, ...displaced, ...prev.inventory],
    runes: nextRunes,
    stats: {
      totalRuns: prev.stats.totalRuns + 1,
      totalKills: prev.stats.totalKills + summary.kills,
      totalBossKills: prev.stats.totalBossKills + (summary.bossKilled ? 1 : 0),
      totalLegendaries: prev.stats.totalLegendaries + legCount,
      bestFloor: Math.max(prev.stats.bestFloor, clearedFloor),
    },
  };
}

type ScreenState = 'title' | 'lobby' | 'battle';

export const TowerApp: React.FC = () => {
  const [lang, setLang] = useTowerLang();
  const [save, setSave] = useState<TowerSaveData>(() => loadTowerSave());
  const [screen, setScreen] = useState<ScreenState>('title');
  const [activeFloor, setActiveFloor] = useState<FloorDef>(() => getFloorDef(1));
  const [runNonce, setRunNonce] = useState(0);
  const [autoPitStop, setAutoPitStop] = useState<AutoPitStopState | null>(null);
  const [autoPlay, setAutoPlay] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tower_babel_autoplay') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    towerAudio.loadManifest();
    towerAudio.syncSettings(save.settings.bgmVolume, save.settings.sfxVolume, save.settings.muted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    warmTowerAssetsIdle(save.selectedHero);
  }, [save.selectedHero]);

  useEffect(() => {
    if (screen === 'title') {
      towerAudio.playBgm('BGM_Title');
    } else if (screen === 'lobby') {
      towerAudio.playBgm('BGM_Lobby');
    }
  }, [screen]);

  const updateSave = useCallback((updater: (prev: TowerSaveData) => TowerSaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveTowerData(next);
      return next;
    });
  }, []);

  const handleToggleLang = () => {
    setLang(lang === 'ko' ? 'en' : 'ko');
  };

  const handleToggleAutoPlay = () => {
    setAutoPlay((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('tower_babel_autoplay', next ? '1' : '0');
      } catch {
        // ignore quota/private mode
      }
      return next;
    });
  };

  const handleToggleMute = () => {
    towerAudio.unlock();
    updateSave((prev) => {
      const nextMuted = !prev.settings.muted;
      towerAudio.syncSettings(prev.settings.bgmVolume, prev.settings.sfxVolume, nextMuted);
      return {
        ...prev,
        settings: { ...prev.settings, muted: nextMuted },
      };
    });
  };

  const handleChangeQuality = (quality: 'auto' | 'high' | 'low') => {
    updateSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, quality },
    }));
  };

  const handleStartRun = (floorNum: number, isChaos = false) => {
    towerAudio.unlock();
    setAutoPitStop(null);
    const def = isChaos ? getChaosFloorDef(floorNum) : getFloorDef(floorNum);
    setActiveFloor(def);
    setRunNonce((n) => n + 1);
    if (!isChaos) {
      updateSave((prev) => ({ ...prev, selectedFloor: floorNum }));
    }
    setScreen('battle');
  };

  const handleFinishRun = (summary: RunResultSummary, equippedFromLoot: EquipItem[]) => {
    updateSave((prev) => applyRunSummary(prev, summary, equippedFromLoot));
  };

  const handleAutoCampPitStop = (summary: RunResultSummary, nextNum: number, nextIsChaos: boolean, isRetry: boolean) => {
    const afterRun = applyRunSummary(save, summary, []);
    const { nextSave, report } = runAutoCampUpgrades(afterRun);
    saveTowerData(nextSave);
    setSave(nextSave);
    if (report.enhancedCount > 0 || report.altarUpgrades > 0 || report.runesSocketed > 0) {
      towerAudio.playSfx('UpgradeSmall');
    }
    setAutoPitStop({ nextNum, nextIsChaos, isRetry, report });
    setScreen('lobby');
  };

  return (
    <div className="w-full h-full">
      {screen === 'title' && (
        <TitleScreen
          lang={lang}
          onToggleLang={handleToggleLang}
          save={save}
          onToggleMute={handleToggleMute}
          onEnterCamp={() => setScreen('lobby')}
          onQuickStart={() => handleStartRun(save.selectedFloor, false)}
        />
      )}

      {screen === 'lobby' && (
        <LobbyScreen
          lang={lang}
          onToggleLang={handleToggleLang}
          save={save}
          onUpdateSave={updateSave}
          onToggleMute={handleToggleMute}
          onStartRun={handleStartRun}
          onBackToTitle={() => {
            setAutoPitStop(null);
            setScreen('title');
          }}
          autoPitStop={autoPitStop}
          onCancelAutoPitStop={() => setAutoPitStop(null)}
          onLaunchFromPitStop={() => {
            if (!autoPitStop) return;
            const { nextNum, nextIsChaos } = autoPitStop;
            handleStartRun(nextNum, nextIsChaos);
          }}
        />
      )}

      {screen === 'battle' && (
        <BattleScreen
          key={`${activeFloor.floor}-${activeFloor.isChaos ? 'chaos' : 'normal'}-${runNonce}`}
          lang={lang}
          floor={activeFloor}
          save={save}
          autoPlay={autoPlay}
          onToggleAutoPlay={handleToggleAutoPlay}
          onChangeQuality={handleChangeQuality}
          onFinishRun={handleFinishRun}
          onAutoCampPitStop={handleAutoCampPitStop}
          onExitToCamp={() => setScreen('lobby')}
          onNextFloor={(nextF, isChaos = false) => handleStartRun(nextF, isChaos)}
        />
      )}
    </div>
  );
};
