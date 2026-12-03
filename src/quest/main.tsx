import React from 'react';
import ReactDOM from 'react-dom/client';
import { QuestApp } from './QuestApp';
import './quest.css';

const rootEl = document.getElementById('quest-root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <QuestApp />
    </React.StrictMode>,
  );
}
