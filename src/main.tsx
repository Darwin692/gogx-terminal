import React from 'react';
import {createRoot} from 'react-dom/client';
import './index.css';
import './lib/will-motion.css';
import {GogxTerminalStandalone} from './trade/GogxTerminalStandalone';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <GogxTerminalStandalone />
  </React.StrictMode>,
);
