/**
 * Renderer entry point: mounts the root React component into index.html (#root).
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

const rootElement = document.getElementById('root');

// Fail fast at runtime and narrow HTMLElement | null to HTMLElement for strict TypeScript.
if (!rootElement) {
  throw new Error('Root element #root was not found in index.html');
}

// Hand control of #root to React with dev-time safety checks (StrictMode).
createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
