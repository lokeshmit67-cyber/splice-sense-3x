import React from 'react';
import { MapPin, ShieldCheck, Radio, Layers } from 'lucide-react';
import { NavRoute } from '../types';
import { BrandLogo } from './BrandLogo';
import { useAppData } from '../context/AppDataContext';
import { formatFullDate } from '../data/defaults';

interface FooterProps {
  onNavigate: (route: NavRoute) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const { siteConfig } = useAppData();

  const go = (route: NavRoute) => {
    onNavigate(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="mt-20 bg-[#040912] border-t border-sky-500/20 relative overflow-hidden">
      <div className="h-[3px] w-full bg-gradient-to-r from-sky-500 via-cyan-400 to-orange-500" />

      {/* Top Engineering Strip */}
      <div className="border-b border-slate-800/80 bg-[#071120]/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="flex items-start gap-3">
            <Radio className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-white">Multi-Sensor Splice Tracking</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Vibration RMS, frequency, amplitude, temperature &amp; strain load.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Layers className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-white">Scalable Conveyor Tiers</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Flexible sensor arrays tailored for Small, Medium, and Large lines.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-white">Tamil Nadu · India · Global</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Interactive Google Maps industrial corridor intelligence.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Balanced 3-Column Footer Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-5 space-y-4">
          <BrandLogo logoUrl={siteConfig.brandLogoUrl} size="lg" />
          <p className="text-sm font-semibold text-sky-300 tracking-wide">
            {siteConfig.tagline}
          </p>
          <p className="text-sm text-slate-400 leading-relaxed max-w-md">
            AI-assisted industrial conveyor belt joint health monitoring platform engineered for proactive splice diagnostics, smooth 3D simulation, and maintenance readiness.
          </p>
          <div className="inline-flex items-center gap-2 text-xs text-slate-400 font-mono pt-1">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Updated: {formatFullDate()}</span>
          </div>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
            Platform
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-400">
            <li>
              <button onClick={() => go('home')} className="hover:text-sky-400 transition-colors cursor-pointer">
                Home Overview
              </button>
            </li>
            <li>
              <button onClick={() => go('demo')} className="hover:text-sky-400 transition-colors cursor-pointer">
                Live Splice Lab
              </button>
            </li>
            <li>
              <button onClick={() => go('system')} className="hover:text-sky-400 transition-colors cursor-pointer">
                SpliceSense-3X
              </button>
            </li>
            <li>
              <button onClick={() => go('monitoring')} className="hover:text-sky-400 transition-colors cursor-pointer">
                Live Monitoring Data
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-4 space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
            Diagnostics &amp; Team
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-400">
            <li>
              <button onClick={() => go('condition')} className="hover:text-sky-400 transition-colors cursor-pointer">
                Joint Condition Stages
              </button>
            </li>
            <li>
              <button onClick={() => go('pulse')} className="hover:text-sky-400 transition-colors cursor-pointer">
                Pulse Command
              </button>
            </li>
            <li>
              <button onClick={() => go('map')} className="hover:text-sky-400 transition-colors cursor-pointer">
                Industry Map (Google Maps)
              </button>
            </li>
            <li>
              <button onClick={() => go('team')} className="hover:text-sky-400 transition-colors cursor-pointer">
                Project Team Members
              </button>
            </li>
            <li>
              <button onClick={() => go('resources')} className="hover:text-sky-400 transition-colors cursor-pointer">
                Resources &amp; References
              </button>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Legal Bar */}
      <div className="border-t border-slate-800/80 bg-[#03070f]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} SpliceSense-3X Engineering Project. All rights reserved.</p>
          <p>
            Simulated demonstration readings and provisional thresholds are illustrative until connected to calibrated industrial sensors.
          </p>
        </div>
      </div>
    </footer>
  );
};
