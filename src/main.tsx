import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Google Maps Platform Case A (demo key) auth/quota signal listener
declare global {
  interface Window {
    gm_authFailure?: () => void;
    __gmpQuotaNotified?: boolean;
  }
}

const dispatchGmpQuotaError = () => {
  if (window.__gmpQuotaNotified) return;
  window.__gmpQuotaNotified = true;
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

window.gm_authFailure = () => {
  dispatchGmpQuotaError();
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  const text = args.map((a) => (typeof a === 'string' ? a : String(a ?? ''))).join(' ');
  if (
    text.includes('OverQuotaMapError') ||
    text.includes('QuotaExceededError') ||
    text.includes('REQUEST_DENIED') ||
    text.includes('ApiNotActivatedMapError')
  ) {
    dispatchGmpQuotaError();
  }
  origConsoleError.apply(console, args);
};

createRoot(document.getElementById('root')!).render(<App />);
