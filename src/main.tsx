import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { play } from './audio/sounds';
import { applySettings, loadSettings } from './settings';
import './styles.css';

applySettings(loadSettings());

// Every button and link clicks.
document.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest('button, a, [role="button"]')) play('tap');
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
