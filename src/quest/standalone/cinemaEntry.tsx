import React from 'react';
import ReactDOM from 'react-dom/client';
import '../quest.css';
import { QuestCinemaPage } from './QuestCinemaPage';

const rootEl = document.getElementById('quest-standalone-root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <QuestCinemaPage />
    </React.StrictMode>,
  );
}
