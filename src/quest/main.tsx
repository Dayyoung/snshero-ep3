import React from 'react';
import ReactDOM from 'react-dom/client';
import { QuestApp } from './QuestApp';
import './quest.css';
import '../dia/diaRpg.css';
import { installQuarterViewMode } from '../dia/quarterViewPatch';
import { installArenaQuarterViewMode } from '../dia/arenaQuarterViewPatch';
import { installDiaRpgBridge } from '../dia/diaEngineBridge';
import { installDiaArenaSkillsBridge } from '../dia/diaArenaSkillsBridge';
import { installDiaBossPatterns } from '../dia/diaBossPatternsPatch';
import { DiaRpgOverlay } from '../dia/DiaRpgOverlay';
import { markDiaRuntimeActive } from '../dia/diaViewMode';
import { installDiaPixelGraphicsBridge } from '../dia/diaGraphicsMode';

declare global {
  interface Window {
    __QUEST_MOUNTED__?: boolean;
    __QUEST_CLEAR_BOOT_WATCHDOG__?: () => void;
  }
}

window.addEventListener('vite:preloadError', (event) => {
  try {
    const key = 'snshero_quest_chunk_retry';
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

// Activate Diablo 2 RPG System & toggleable 2D/3D Quarter-View Isometric mode for /game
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
