import React from 'react';
import ReactDOM from 'react-dom/client';
import '../quest/quest.css';
import { QuestApp } from '../quest/QuestApp';
import { installQuarterViewMode } from './quarterViewPatch';
import { installArenaQuarterViewMode } from './arenaQuarterViewPatch';

// Activate 2:1 Quarter-View Isometric mode ONLY for /dia (Field, Village & Tower/Arena)
installQuarterViewMode();
installArenaQuarterViewMode();

const rootEl = document.getElementById('quest-root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <QuestApp />
    </React.StrictMode>,
  );
}
