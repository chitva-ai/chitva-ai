import {lazy, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// The Live Art Stage is its own page (/stage), loaded only when visited.
const StageApp = lazy(() => import('./stage/StageApp'));
const isStage = /^\/stage\/?$/.test(window.location.pathname);

createRoot(document.getElementById('root')!).render(
  isStage ? (
    <Suspense fallback={null}>
      <StageApp />
    </Suspense>
  ) : (
    <App />
  )
);

// Visit statistics (packages/analytics), after everything the app itself needs.
window.addEventListener('load', () => void import('./analytics').catch(() => {}));
