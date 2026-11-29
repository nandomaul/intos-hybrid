import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './decision/offline';

// Preserve bookmarks made in the earlier decision-chat preview, including Pages subpaths.
const base = import.meta.env.BASE_URL;
const previousPaths: Record<string, string> = {
  '#chat': 'general',
  '#tasks': 'workspace/tasks',
  '#calendar': 'opportunity/calendar',
  '#experiment': 'opportunity/algorithm-quest/experiment',
  '#history': 'opportunity/algorithm-quest/memory',
};
const destination = previousPaths[location.hash];
if (destination && [base, base + 'index.html', base + 'general'].includes(location.pathname)) {
  history.replaceState(history.state, '', base + destination + location.search);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
