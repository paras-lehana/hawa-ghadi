/**
 * Browser entry point.
 *
 * Responsibility: apply the stored display preferences, load the fonts and the shell's styles,
 * and mount the app with the history router. Boundary: no logic here; routes live in App.tsx.
 * Fonts are self-hosted files bundled from npm (no external requests, `font-src 'self'`). The
 * plan page brings its own styles with its lazy chunk.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { applyStoredPreferences } from './lib/preferences';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/surfaces.css';
import './styles/layout.css';
import './styles/forms.css';
import './styles/home.css';
import './styles/print.css';

// Before the first render, so a reader who chose dark never sees a light flash.
applyStoredPreferences();

const container = document.getElementById('root');
if (container !== null) {
  createRoot(container).render(
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>,
  );
}
