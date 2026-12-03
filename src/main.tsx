import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './style.css';
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;

    // Cuando ya había una versión controlando la página, recarga una sola vez
    // al activarse la actualización. La primera instalación no interrumpe la carga.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker.register('/sw.js')
      .then((registration) => registration.update())
      .catch(() => {
        // La app sigue funcionando aunque el navegador no permita registrar el SW.
      });
  });
}
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);