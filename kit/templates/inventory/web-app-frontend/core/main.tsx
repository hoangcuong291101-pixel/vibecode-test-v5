import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import './styles/fonts';
import App from './App';
import { initMode } from './theme-mode';

// Set light/dark before the first render so the page does not flash the wrong colors.
initMode();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
