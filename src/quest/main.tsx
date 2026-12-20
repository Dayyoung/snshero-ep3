import React from 'react';
import ReactDOM from 'react-dom/client';
import { QuestApp } from './QuestApp';
import './quest.css';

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

const rootEl = document.getElementById('quest-root');
if (rootEl) {
  window.__QUEST_MOUNTED__ = true;
  window.__QUEST_CLEAR_BOOT_WATCHDOG__?.();
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <QuestApp />
    </React.StrictMode>,
  );
}
