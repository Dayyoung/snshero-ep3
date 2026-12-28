import React from 'react';
import ReactDOM from 'react-dom/client';
import { RoundApp } from './RoundApp';
import './round.css';

ReactDOM.createRoot(document.getElementById('round-root')!).render(
  <React.StrictMode>
    <RoundApp />
  </React.StrictMode>
);
