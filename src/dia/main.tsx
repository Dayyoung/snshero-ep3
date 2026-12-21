import React from 'react';
import ReactDOM from 'react-dom/client';
import { DiaApp } from './DiaApp';
import './dia.css';

const rootEl = document.getElementById('dia-root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <DiaApp />
    </React.StrictMode>,
  );
}
