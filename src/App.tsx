import { useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AlertTriangle, ExternalLink, X } from 'lucide-react';
import { AppDataProvider } from './context/AppDataContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { NavRoute } from './types';
import { HomePage } from './pages/HomePage';
import { SystemDemoPage } from './pages/SystemDemoPage';
import { SpliceSensePage } from './pages/SpliceSensePage';
import { LiveMonitoringPage } from './pages/LiveMonitoringPage';
import { JointConditionPage } from './pages/JointConditionPage';
import { HealthPulsePage } from './pages/HealthPulsePage';
import { IndustryMapPage } from './pages/IndustryMapPage';
import { ManagementPage } from './pages/ManagementPage';
import { TeamPage } from './pages/TeamPage';
import { ResourcesPage } from './pages/ResourcesPage';
import { AdminPage } from './pages/AdminPage';

function AppShell() {
  const [route, setRoute] = useState<NavRoute>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const renderPage = () => {
    switch (route) {
      case 'home':
        return <HomePage onNavigate={setRoute} />;
      case 'demo':
        return <SystemDemoPage />;
      case 'system':
        return <SpliceSensePage />;
      case 'monitoring':
        return <LiveMonitoringPage />;
      case 'condition':
        return <JointConditionPage />;
      case 'pulse':
        return <HealthPulsePage />;
      case 'map':
        return <IndustryMapPage />;
      case 'management':
        return <ManagementPage />;
      case 'team':
        return <TeamPage />;
      case 'resources':
        return <ResourcesPage />;
      case 'admin':
        return <AdminPage />;
      default:
        return <HomePage onNavigate={setRoute} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#060d18] text-slate-100 flex flex-col">
      <Navbar
        currentRoute={route}
        onNavigate={setRoute}
        drawerOpen={drawerOpen}
        setDrawerOpen={setDrawerOpen}
      />

      {quotaExceeded && (
        <div
          role="alert"
          className="fixed top-16 left-0 right-0 z-30 bg-amber-500/95 text-[#1f1300] px-4 py-2.5 text-sm font-medium flex items-center justify-between gap-3 border-b border-amber-600/50 shadow-lg"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="truncate">
              Google Maps quota or key restriction reached. Upgrade your Cloud billing key to restore full map tiles.
            </span>
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline font-semibold shrink-0 hover:opacity-80"
            >
              Learn more
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
          <button
            type="button"
            onClick={() => setQuotaExceeded(false)}
            aria-label="Dismiss map notice"
            className="p-1 rounded hover:bg-amber-600/30 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <main className={`flex-1 ${quotaExceeded ? 'pt-28' : 'pt-16'}`}>{renderPage()}</main>
      <Footer onNavigate={setRoute} />
    </div>
  );
}

const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export default function App() {
  return (
    <ErrorBoundary>
      <APIProvider apiKey={mapsApiKey} language="en" region="IN">
        <AppDataProvider>
          <AppShell />
        </AppDataProvider>
      </APIProvider>
    </ErrorBoundary>
  );
}
