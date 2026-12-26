import React from 'react';
import ReactDOM from 'react-dom/client';
import '../quest/quest.css';
import './diaRpg.css';
import { QuestApp } from '../quest/QuestApp';
import { installQuarterViewMode } from './quarterViewPatch';
import { installArenaQuarterViewMode } from './arenaQuarterViewPatch';
import { installDiaRpgBridge } from './diaEngineBridge';
import { installDiaArenaSkillsBridge } from './diaArenaSkillsBridge';
import { installDiaBossPatterns } from './diaBossPatternsPatch';
import { DiaRpgOverlay } from './DiaRpgOverlay';
import { markDiaRuntimeActive } from './diaViewMode';
import { installDiaPixelGraphicsBridge } from './diaGraphicsMode';

declare global {
  interface Window {
    __QUEST_MOUNTED__?: boolean;
    __QUEST_CLEAR_BOOT_WATCHDOG__?: () => void;
  }
}

window.addEventListener('vite:preloadError', (event) => {
  try {
    const key = 'snshero_dia_chunk_retry';
    const last = Number(sessionStorage.getItem(key) || '0');
    if (!last || Date.now() - last > 15000) {
      event.preventDefault();
      sessionStorage.setItem(key, String(Date.now()));
      window.location.reload();
    }
  } catch {
    // ignore storage errors
  }
});

// Activate 2:1 Quarter-View Isometric mode & Diablo 2 RPG System
markDiaRuntimeActive();
installDiaPixelGraphicsBridge();
installQuarterViewMode();
installArenaQuarterViewMode();
installDiaRpgBridge();
installDiaArenaSkillsBridge();
installDiaBossPatterns();

const rootEl = document.getElementById('quest-root');
if (rootEl) {
  window.__QUEST_MOUNTED__ = true;
  window.__QUEST_CLEAR_BOOT_WATCHDOG__?.();
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <>
        <QuestApp />
        <DiaRpgOverlay />
      </>
    </React.StrictMode>,
  );
}
