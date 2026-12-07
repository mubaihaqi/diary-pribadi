import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';
import { applyUiScaleToDocument, readCachedUiScale } from './utils/uiScale';
import { applyPaletteToDocument, readCachedPalette } from './utils/palette';

applyUiScaleToDocument(readCachedUiScale());
applyPaletteToDocument(readCachedPalette());

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
