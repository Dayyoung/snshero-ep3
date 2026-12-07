import React from 'react';
import ReactDOM from 'react-dom/client';
import '../quest.css';
import { QuestLastWarPage } from './QuestLastWarPage';

const rootEl = document.getElementById('quest-standalone-root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <QuestLastWarPage />
    </React.StrictMode>,
  );
}
