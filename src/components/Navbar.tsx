import React, { useEffect } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Cpu,
  FileText,
  Home,
  Lock,
  Map as MapIcon,
  Menu,
  Radio,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { NavRoute } from '../types';
import { BrandLogo } from './BrandLogo';
import { useAppData } from '../context/AppDataContext';
import { formatFullDate } from '../data/defaults';

interface NavbarProps {
  currentRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
}

const MAIN_NAV_ITEMS: {
  id: NavRoute;
  label: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  {
    id: 'demo',
    label: 'Live Splice Lab',
    subtitle: 'With vs Without 3X Arena',
    icon: Sparkles,
  },
  { id: 'system', label: 'SpliceSense-3X', subtitle: 'Small · Medium · Large', icon: Cpu },
  { id: 'monitoring', label: 'Live Monitoring Data', icon: Activity },
  { id: 'condition', label: 'Joint Condition', icon: AlertTriangle },
  {
    id: 'pulse',
    label: 'Pulse Command',
    subtitle: 'Real-Time Health Radar',
    icon: Radio,
  },
  { id: 'map', label: 'Industry Map', subtitle: 'TN · India · Worldwide', icon: MapIcon },
  { id: 'management', label: 'Management', icon: FileText },
  { id: 'team', label: 'Team Members', icon: Users },
  { id: 'resources', label: 'Resources & References', icon: BookOpen },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentRoute,
  onNavigate,
  drawerOpen,
  setDrawerOpen,
}) => {
  const { siteConfig, isAdmin } = useAppData();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && drawerOpen) setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, setDrawerOpen]);

  const handleSelect = (route: NavRoute) => {
    onNavigate(route);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* Fixed Navigation Bar: LEFT hamburger, RIGHT exact SpliceSense-3X logo */}
      <header className="fixed top-0 left-0 right-0 z-40 h-16 bg-[#060d18]/95 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(!drawerOpen)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-slate-700/80 bg-[#0f1e35] hover:bg-[#172c4a] text-slate-100 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {drawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <span className="hidden sm:inline-block text-xs font-mono text-slate-400 tabular-nums">
            {formatFullDate()}
          </span>
        </div>

        <button
          type="button"
          onClick={() => handleSelect('home')}
          aria-label="SpliceSense-3X Home"
          className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-lg"
        >
          <BrandLogo logoUrl={siteConfig.brandLogoUrl} size="sm" />
        </button>
      </header>

      {/* Backdrop overlay */}
      <div
        onClick={() => setDrawerOpen(false)}
        className={`fixed inset-0 z-50 bg-black/70 transition-opacity duration-200 ${
          drawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden="true"
      />

      {/* Side Navigation Drawer */}
      <aside
        aria-label="Main navigation"
        className={`fixed top-0 left-0 bottom-0 z-50 w-80 max-w-[86vw] bg-[#091323] border-r border-slate-800 flex flex-col transition-transform duration-300 ease-out ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-800/80 flex items-center justify-between shrink-0">
          <BrandLogo logoUrl={siteConfig.brandLogoUrl} size="sm" />
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {MAIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                    : 'text-slate-200 hover:text-white hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-sky-400' : 'text-slate-400'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-sm font-medium leading-tight truncate">{item.label}</div>
                  {item.subtitle && (
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {item.subtitle}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </nav>

        {/* Separated Restricted Admin Login Section */}
        <div className="p-3 border-t border-slate-800/90 bg-[#07101e] space-y-2.5">
          <button
            type="button"
            onClick={() => handleSelect('admin')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left transition-colors cursor-pointer border ${
              currentRoute === 'admin'
                ? 'bg-orange-500/20 text-orange-200 border-orange-500/45'
                : 'bg-[#0f1c31] hover:bg-orange-500/15 text-orange-300 border-orange-500/25'
            }`}
          >
            <Lock className="w-4 h-4 shrink-0 text-orange-400" />
            <div className="min-w-0">
              <div className="text-sm font-semibold leading-tight">
                {isAdmin ? 'Admin Dashboard' : 'Admin Login'}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {isAdmin ? 'Verified editor access active' : 'Authorized editors only'}
              </div>
            </div>
          </button>
          <p className="text-[11px] text-slate-500 px-1 leading-relaxed">
            Public viewers have read-only access. Configuration controls require authorized editor access.
          </p>
        </div>
      </aside>
    </>
  );
};
