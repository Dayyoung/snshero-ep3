import React from 'react';
import ReactDOM from 'react-dom/client';
import '../quest.css';
import { QuestAdSenseShell } from '../components/QuestAdSenseShell';
import { QuestCinemaPage } from './QuestCinemaPage';

const rootEl = document.getElementById('quest-standalone-root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <QuestAdSenseShell pageKey="quest-cinema">
        <QuestCinemaPage />
      </QuestAdSenseShell>
    </React.StrictMode>,
  );
}
