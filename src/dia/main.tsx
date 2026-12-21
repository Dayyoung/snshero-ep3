import React from 'react';
import ReactDOM from 'react-dom/client';
import '../quest/quest.css';
import { QuestApp } from '../quest/QuestApp';
import { installQuarterViewMode } from './quarterViewPatch';

// Activate 2:1 Diablo II Quarter-View Isometric mode & Nano Banana 8-directional sprites ONLY for /dia
installQuarterViewMode();

const rootEl = document.getElementById('quest-root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <QuestApp />
    </React.StrictMode>,
  );
}
