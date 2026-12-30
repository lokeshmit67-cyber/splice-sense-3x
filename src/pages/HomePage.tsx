import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  ExternalLink,
  Gauge,
  MapPin,
  Search,
  Thermometer,
  Waves,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { NavRoute, TargetCompany } from '../types';
import { useAppData } from '../context/AppDataContext';
import { BrandLogo } from '../components/BrandLogo';
import { GoogleIndustryMap } from '../components/GoogleIndustryMap';
import { HERO_CONVEYOR_IMG, SPLICE_DIAGRAM_IMG } from '../data/defaults';
import { DEPLOYMENT_NETWORK_TARGETS, getDeploymentNetworkCatalog } from '../data/industryCatalog';
import { calculateDowntimeReductionPct } from '../utils/classification';

interface HomePageProps {
  onNavigate: (route: NavRoute) => void;
}

function useAnimatedNumber(target: number, duration = 1100): number {
  const [val, setVal] = useState(0);
  useEffect(() => {
    const start = 0;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min((now - t0) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(start + (target - start) * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return val;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const { siteConfig, announcements, targetCompanies } = useAppData();
  const [selectedCompany, setSelectedCompany] = useState<TargetCompany | null>(null);
  const deploymentSites = getDeploymentNetworkCatalog();

  const animatedCompanies = useAnimatedNumber(siteConfig.companiesEstimate);
  const animatedDowntime = useAnimatedNumber(siteConfig.downtimeDaysScenario);

  const row1 = targetCompanies.filter((c) => c.row === 1).sort((a, b) => a.order - b.order);
  const row2 = targetCompanies.filter((c) => c.row === 2).sort((a, b) => a.order - b.order);

  const downtimeReduction = calculateDowntimeReductionPct(
    siteConfig.baselineDowntimeDays,
    siteConfig.monitoredDowntimeDays
  );
  const costReduction = calculateDowntimeReductionPct(
    siteConfig.baselineMaintenanceCost,
    siteConfig.monitoredMaintenanceCost
  );

  const impactChartData = [
    {
      metric: 'Downtime (days)',
      Conventional: siteConfig.baselineDowntimeDays,
      'SpliceSense-3X': siteConfig.monitoredDowntimeDays,
    },
    {
      metric: 'Maint. Events',
      Conventional: siteConfig.baselineMaintenanceFreq,
      'SpliceSense-3X': siteConfig.monitoredMaintenanceFreq,
    },
    {
      metric: 'Failure Exp. (%)',
      Conventional: siteConfig.baselineFailureExposure,
      'SpliceSense-3X': siteConfig.monitoredFailureExposure,
    },
    {
      metric: 'Response (hrs)',
      Conventional: siteConfig.baselineResponseHours,
      'SpliceSense-3X': siteConfig.monitoredResponseHours,
    },
  ];

  const go = (r: NavRoute) => {
    onNavigate(r);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderCompanyCard = (c: TargetCompany, key: string, hoverBorder: string) => (
    <button
      key={key}
      type="button"
      onClick={() => setSelectedCompany(c)}
      className={`mx-2 w-72 shrink-0 text-left bg-[#0f1e35] border border-slate-800 ${hoverBorder} rounded-xl px-5 py-4 flex items-center gap-4 transition-all hover:-translate-y-0.5 cursor-pointer`}
    >
      <div
        className="h-12 w-12 rounded-lg border bg-[#060d18] flex items-center justify-center shrink-0 overflow-hidden"
        style={{ borderColor: `${c.accentColor}77` }}
      >
        {c.logoUrl ? (
          <img
            src={c.logoUrl}
            alt={`${c.name} logo`}
            referrerPolicy="no-referrer"
            className="max-h-10 max-w-10 object-contain"
          />
        ) : (
          <span
            className="font-display text-sm font-bold tracking-wider"
            style={{ color: c.accentColor }}
          >
            {c.shortMark}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-base font-semibold text-white truncate">{c.name}</p>
        <p className="text-xs text-slate-400 truncate">{c.sector}</p>
        <p className="text-[11px] text-sky-400 mt-1 flex items-center gap-1">
          <ExternalLink className="w-3 h-3" /> View profile
        </p>
      </div>
    </button>
  );

  return (
    <div className="space-y-20">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-slate-800/80 bg-[#060d18]">
        <div className="absolute inset-0">
          <img
            src={HERO_CONVEYOR_IMG}
            alt="Industrial bulk material conveyor belt corridor"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#060d18] via-[#060d18]/88 to-[#060d18]/55" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060d18] via-transparent to-[#060d18]/60" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <BrandLogo logoUrl={siteConfig.brandLogoUrl} size="lg" />

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.06]">
                {siteConfig.heroHeading}
              </h1>

              <p className="text-xl sm:text-2xl text-sky-300 font-medium max-w-2xl">
                {siteConfig.tagline}
              </p>

              <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                Continuous multi-sensor monitoring engineered for industrial conveyor belt splices—turning vibration, frequency, thermal, and strain signals into actionable maintenance visibility before failure.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => go('system')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm tracking-wide transition-colors cursor-pointer"
                >
                  EXPLORE THE SYSTEM
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => go('demo')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#0f1e35] hover:bg-[#172c4a] border border-orange-500/60 text-orange-300 font-semibold text-sm tracking-wide transition-colors cursor-pointer"
                >
                  VIEW LIVE SPLICE LAB
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-xl overflow-hidden border border-slate-700/70 bg-[#0a1526] shadow-2xl">
                <img
                  src={HERO_CONVEYOR_IMG}
                  alt="High-capacity mining conveyor belt"
                  referrerPolicy="no-referrer"
                  className="w-full h-60 sm:h-68 object-cover"
                />
                <div className="px-4 py-3 bg-[#091323] border-t border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Animated Belt Splice Pass</span>
                    <span className="font-mono text-sky-400">3.6 m/s nominal</span>
                  </div>
                  <div className="relative h-7 rounded bg-[#060d18] border border-slate-800 overflow-hidden">
                    <div className="animate-belt-scroll flex w-[200%] h-full items-center">
                      {Array.from({ length: 16 }).map((_, i) => (
                        <div key={i} className="flex-1 flex items-center justify-around px-1">
                          <span className="w-3 h-2 rounded-sm bg-slate-600/80" />
                          {i % 8 === 3 ? (
                            <span className="w-6 h-4 rounded-sm bg-orange-500 border border-orange-300/70" />
                          ) : (
                            <span className="w-2.5 h-1.5 rounded-sm bg-sky-500/50" />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ANNOUNCEMENTS & INDUSTRY IN MOTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 space-y-5">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-wide">
                ANNOUNCEMENTS
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                Latest updates from the SpliceSense-3X monitoring platform
              </p>
            </div>

            <div className="space-y-3">
              {announcements.map((item) => (
                <article
                  key={item.id}
                  className="bg-[#0f1e35] border border-slate-800 rounded-xl p-5 hover:border-sky-500/40 transition-colors space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-mono text-slate-400 tabular-nums">{item.date}</span>
                    <span
                      className={`font-semibold ${
                        item.priority === 'Urgent'
                          ? 'text-red-400'
                          : item.priority === 'Important'
                            ? 'text-orange-400'
                            : 'text-sky-400'
                      }`}
                    >
                      {item.priority}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{item.description}</p>
                </article>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-wide">
                INDUSTRY IN MOTION
              </h2>
              <p className="text-sm text-orange-300/90 mt-1">
                Illustrative industrial planning assumptions
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-5 space-y-2">
                <p className="text-sm text-slate-400">Estimated conveyor-using companies</p>
                <p className="font-mono text-4xl font-bold text-sky-400 tabular-nums">
                  {animatedCompanies.toLocaleString()}+
                </p>
                <p className="text-xs text-slate-500">Global industrial estimate</p>
              </div>

              <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-5 space-y-2">
                <p className="text-sm text-slate-400">Conveyor-related workforce</p>
                <p className="font-mono text-4xl font-bold text-white tabular-nums">
                  {siteConfig.workersPerConveyorMin}–{siteConfig.workersPerConveyorMax}
                </p>
                <p className="text-xs text-slate-500">Workers per conveyor assumption</p>
              </div>

              <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-5 space-y-2">
                <p className="text-sm text-slate-400">Conveyor downtime scenario</p>
                <p className="font-mono text-4xl font-bold text-orange-400 tabular-nums">
                  {animatedDowntime} days
                </p>
                <p className="text-xs text-slate-500">Annual reactive outage scenario</p>
              </div>

              <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-5 space-y-2">
                <p className="text-sm text-slate-400">Maintenance impact</p>
                <p className="text-sm text-slate-200 leading-relaxed">
                  {siteConfig.maintenanceImpactNote}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TARGET INDUSTRIES */}
      <section className="space-y-6 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="border-b border-slate-800 pb-3">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-wide">
              OUR TARGET INDUSTRIES
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Select any industrial partner to view conveyor usage details. Hover to pause.
            </p>
          </div>
        </div>

        <div className="marquee-wrapper w-full overflow-hidden py-1">
          <div className="animate-marquee-ltr gap-4">
            {[...row1, ...row1].map((c, idx) =>
              renderCompanyCard(c, `r1-${c.id}-${idx}`, 'hover:border-sky-400/70')
            )}
          </div>
        </div>

        <div className="marquee-wrapper w-full overflow-hidden py-1">
          <div className="animate-marquee-rtl gap-4">
            {[...row2, ...row2].map((c, idx) =>
              renderCompanyCard(c, `r2-${c.id}-${idx}`, 'hover:border-orange-400/70')
            )}
          </div>
        </div>
      </section>

      {/* Company Detail & Google Search Modal */}
      {selectedCompany && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setSelectedCompany(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#0c1a30] border border-slate-700 p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className="h-14 w-14 rounded-xl border bg-[#060d18] flex items-center justify-center shrink-0"
                  style={{ borderColor: selectedCompany.accentColor }}
                >
                  <span
                    className="font-display text-base font-bold"
                    style={{ color: selectedCompany.accentColor }}
                  >
                    {selectedCompany.shortMark}
                  </span>
                </div>
                <div>
                  <h3 className="font-display text-2xl font-bold text-white">
                    {selectedCompany.name}
                  </h3>
                  <p className="text-sm text-sky-400">{selectedCompany.sector}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCompany(null)}
                aria-label="Close company details"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm border-t border-slate-800 pt-4">
              {selectedCompany.headquarters && (
                <div>
                  <span className="text-slate-400 text-xs uppercase tracking-wider">Headquarters / Key Hub</span>
                  <p className="text-slate-100 mt-0.5">{selectedCompany.headquarters}</p>
                </div>
              )}
              <div>
                <span className="text-slate-400 text-xs uppercase tracking-wider">Conveyor System Application</span>
                <p className="text-slate-200 mt-0.5 leading-relaxed">
                  {selectedCompany.conveyorUse ||
                    `${selectedCompany.name} operates high-capacity bulk handling conveyor systems suitable for splice health monitoring.`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={`https://www.google.com/search?q=${encodeURIComponent(
                  selectedCompany.searchQuery || `${selectedCompany.name} ${selectedCompany.sector} conveyor belt`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors"
              >
                <Search className="w-4 h-4" />
                Explore Company
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${selectedCompany.name} ${selectedCompany.headquarters || ''}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-orange-500/50 text-orange-300 hover:bg-orange-500/15 font-semibold text-sm transition-colors"
              >
                <MapPin className="w-4 h-4" />
                Location Map
              </a>
            </div>
          </div>
        </div>
      )}

      {/* WHAT IS SPLICESENSE-3X */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-wide">
              WHAT IS SPLICESENSE-3X?
            </h2>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
              {siteConfig.aboutSummary}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-4 space-y-1.5">
                <Waves className="w-5 h-5 text-sky-400" />
                <h3 className="text-base font-semibold text-white">Vibration Monitoring</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Captures frame-transmitted impact energy as splices cross monitoring idlers.
                </p>
              </div>
              <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-4 space-y-1.5">
                <Activity className="w-5 h-5 text-sky-400" />
                <h3 className="text-base font-semibold text-white">Frequency &amp; Amplitude</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Tracks harmonic shift and peak acceleration signatures tied to joint wear.
                </p>
              </div>
              <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-4 space-y-1.5">
                <Thermometer className="w-5 h-5 text-orange-400" />
                <h3 className="text-base font-semibold text-white">Temperature Monitoring</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Identifies localized hysteresis heating and roller friction around splice zones.
                </p>
              </div>
              <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-4 space-y-1.5">
                <Gauge className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-semibold text-white">Strain &amp; Load Monitoring</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Evaluates tension deviation against calibrated conveyor baseline load limits.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-xl overflow-hidden border border-slate-800 bg-[#0a1526]">
              <img
                src={SPLICE_DIAGRAM_IMG}
                alt="Conveyor belt splice joint cutaway with vibration, temperature, and strain sensors"
                referrerPolicy="no-referrer"
                className="w-full h-80 sm:h-96 object-cover"
              />
              <div className="px-5 py-3.5 bg-[#091323] border-t border-slate-800 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" />
                  Vibration Sensor
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-orange-400" />
                  Temperature Sensor
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                  Strain / Load Sensor
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BUSINESS IMPACT COMPARISON */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="border-b border-slate-800 pb-3">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-wide flex items-center gap-2.5">
            <BarChart3 className="w-7 h-7 text-sky-400" />
            BUSINESS IMPACT COMPARISON
          </h2>
          <p className="text-sm text-orange-300/90 mt-1">
            Illustrative scenario comparing Conventional Maintenance vs. SpliceSense-3X
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-5 space-y-1">
            <p className="text-sm text-slate-400">Estimated Downtime Reduction</p>
            <p className="font-mono text-3xl font-bold text-sky-400 tabular-nums">
              {downtimeReduction.toFixed(1)}%
            </p>
            <p className="text-xs text-slate-500 font-mono">
              ({siteConfig.baselineDowntimeDays}d − {siteConfig.monitoredDowntimeDays}d) / {siteConfig.baselineDowntimeDays}d
            </p>
          </div>
          <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-5 space-y-1">
            <p className="text-sm text-slate-400">Est. Maintenance Cost Difference</p>
            <p className="font-mono text-3xl font-bold text-orange-400 tabular-nums">
              {costReduction.toFixed(1)}% lower
            </p>
            <p className="text-xs text-slate-500 font-mono">
              Index {siteConfig.baselineMaintenanceCost} → {siteConfig.monitoredMaintenanceCost}
            </p>
          </div>
          <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-5 space-y-1">
            <p className="text-sm text-slate-400">Est. Productivity Improvement</p>
            <p className="font-mono text-3xl font-bold text-emerald-400 tabular-nums">
              +{siteConfig.estimatedProductivityGain}%
            </p>
            <p className="text-xs text-slate-500">Illustrative uptime scenario</p>
          </div>
        </div>

        <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-5">
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={impactChartData} margin={{ top: 12, right: 20, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="metric" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#091323',
                    border: '1px solid rgba(148,163,184,0.25)',
                    borderRadius: '8px',
                    color: '#f1f5f9',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Conventional" fill="#f97316" radius={[6, 6, 0, 0]} />
                <Bar dataKey="SpliceSense-3X" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* SPLICESENSE-3X TARGET DEPLOYMENT MAP (10 TN · 36 India · 128 Worldwide) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-wide flex items-center gap-2.5">
              <MapPin className="w-7 h-7 text-orange-400" />
              SPLICESENSE-3X DEPLOYMENT NETWORK
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Illustrative deployment map showing facilities equipped with SpliceSense-3X splice monitoring nodes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0f1e35] border border-orange-500/40">
              <span
                className="relative inline-flex items-center justify-center w-6 h-6 rounded-md border border-orange-400 shrink-0"
                style={{ background: 'linear-gradient(135deg, #0ea5e9 0%, #0369a1 65%, #f97316 100%)' }}
              >
                <Activity className="w-3.5 h-3.5 text-white" strokeWidth={2.6} />
                <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400 border border-[#060d18]" />
              </span>
              <span className="font-semibold text-white">SpliceSense-3X Installed</span>
            </div>

            <div className="flex items-center gap-4 px-3.5 py-2 rounded-lg bg-[#0f1e35] border border-slate-800 font-mono">
              <span className="text-slate-300">
                Tamil Nadu: <strong className="text-orange-400">{DEPLOYMENT_NETWORK_TARGETS.tamilnadu}</strong>
              </span>
              <span className="text-slate-300">
                India: <strong className="text-sky-400">{DEPLOYMENT_NETWORK_TARGETS.india}</strong>
              </span>
              <span className="text-slate-300">
                Worldwide: <strong className="text-emerald-400">{DEPLOYMENT_NETWORK_TARGETS.worldwide}</strong>
              </span>
            </div>
          </div>
        </div>

        <GoogleIndustryMap
          locations={deploymentSites}
          center={{ lat: 13.5, lng: 78.8 }}
          zoom={4}
          heightClass="h-[480px]"
          mapTypeId="hybrid"
          installedMarkerMode={true}
        />
      </section>
    </div>
  );
};
