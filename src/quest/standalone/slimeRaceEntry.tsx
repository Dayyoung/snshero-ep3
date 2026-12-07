import React from 'react';
import ReactDOM from 'react-dom/client';
import '../quest.css';
import { QuestSlimeRacePage } from './QuestSlimeRacePage';

const rootEl = document.getElementById('quest-standalone-root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <QuestSlimeRacePage />
    </React.StrictMode>,
  );
}
