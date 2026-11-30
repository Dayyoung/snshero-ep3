import React from 'react';
import ReactDOM from 'react-dom/client';
import { TowerApp } from './TowerApp';
import './tower.css';

ReactDOM.createRoot(document.getElementById('tower-root')!).render(
  <React.StrictMode>
    <TowerApp />
  </React.StrictMode>,
);
