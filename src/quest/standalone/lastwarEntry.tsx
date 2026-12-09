import React from 'react';
import ReactDOM from 'react-dom/client';
import '../quest.css';
import { QuestAdSenseShell } from '../components/QuestAdSenseShell';
import { QuestLastWarPage } from './QuestLastWarPage';

const rootEl = document.getElementById('quest-standalone-root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <QuestAdSenseShell pageKey="quest-lastwar">
        <QuestLastWarPage />
      </QuestAdSenseShell>
    </React.StrictMode>,
  );
}
