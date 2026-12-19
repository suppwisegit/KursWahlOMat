import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import './index.css';

const updateSW = registerSW({ immediate: true });
// Neue Version erkennen, sobald es sie gibt (stündlich + bei Sichtbarkeit)
const checkForUpdate = () => { updateSW(true).catch(() => { /* offline o.ae. */ }); };
window.setInterval(checkForUpdate, 60 * 60 * 1000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkForUpdate();
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
