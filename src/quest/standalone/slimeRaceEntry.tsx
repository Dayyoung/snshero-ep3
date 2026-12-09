import React from 'react';
import ReactDOM from 'react-dom/client';
import '../quest.css';
import { QuestAdSenseShell } from '../components/QuestAdSenseShell';
import { QuestSlimeRacePage } from './QuestSlimeRacePage';

const rootEl = document.getElementById('quest-standalone-root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <QuestAdSenseShell pageKey="quest-slime-race">
        <QuestSlimeRacePage />
      </QuestAdSenseShell>
    </React.StrictMode>,
  );
}
