import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import '@fontsource/poppins/latin-300.css';
import '@fontsource/poppins/latin-ext-300.css';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-ext-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-ext-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-ext-600.css';
import '@fontsource/poppins/latin-700.css';
import '@fontsource/poppins/latin-ext-700.css';
import '@fontsource/poppins/latin-800.css';
import '@fontsource/poppins/latin-ext-800.css';
import '@fontsource/poppins/latin-900.css';
import '@fontsource/poppins/latin-ext-900.css';
import './index.css';
import { initGlobalZoomGuard } from './utils/zoomGuard';
import { getInitialTheme, applyThemeAttribute } from './context/ThemeContext';

// İlk boyama öncesi sistem/kullanıcı temasını CSP uyumlu biçimde uygula
applyThemeAttribute(getInitialTheme());

// Global pencere zoom kilidini başlat (touchpad pinch ve ctrl+wheel koruması)
initGlobalZoomGuard();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
