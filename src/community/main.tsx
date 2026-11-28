import React from 'react';
import ReactDOM from 'react-dom/client';
import './community.css';
import { CommunityApp } from './CommunityApp';

const rootEl = document.getElementById('community-root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <CommunityApp />
    </React.StrictMode>,
  );
}
