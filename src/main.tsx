import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { init } from '@chodev/analytics/web';
import App from './App';
import './utils/pwa';

init({
  siteId: 'cda_prod_a4541c397a2e',
  endpoint: 'https://chodev.pro/api/analytics/collect',
  autoPageview: true,
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
