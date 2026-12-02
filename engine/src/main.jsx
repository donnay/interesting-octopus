import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './index.css'
import { initRuntimeTelemetry } from './utils/analytics'

initRuntimeTelemetry('machina');

// Normalize root-level /share/* URLs into /machina/* when served without Cloud Functions SSR redirects
if (typeof window !== 'undefined') {
  const rawPath = window.location.pathname || '';
  if (!rawPath.startsWith('/machina')) {
    const teamMatch = rawPath.match(/^\/(?:share\/team|share-team)\/([^/?#]+)/);
    const charMatch = rawPath.match(/^\/share\/([^/?#]+)/);
    if (teamMatch) {
      window.history.replaceState(
        null,
        '',
        `/machina/teams/${teamMatch[1]}${window.location.search}${window.location.hash}`
      );
    } else if (charMatch) {
      window.history.replaceState(
        null,
        '',
        `/machina/character/${charMatch[1]}${window.location.search}${window.location.hash}`
      );
    }
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter basename="/machina">
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
