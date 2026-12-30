import React, { useMemo, useState } from 'react';
import { ExternalLink, Globe, Layers, List, Map as MapIcon, MapPin, Search } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { GoogleIndustryMap } from '../components/GoogleIndustryMap';
import { IndustryLocation, MapScope } from '../types';

const CATEGORIES: IndustryLocation['category'][] = [
  'Mining',
  'Steel manufacturing',
  'Cement',
  'Power plants',
  'Ports',
  'Material handling',
];

const CATEGORY_COLORS: Record<IndustryLocation['category'], string> = {
  Mining: '#f97316',
  'Steel manufacturing': '#0284c7',
  Cement: '#f59e0b',
  'Power plants': '#ef4444',
  Ports: '#10b981',
  'Material handling': '#06b6d4',
};

const SCOPE_CONFIG: Record<MapScope, { label: string; center: { lat: number; lng: number }; zoom: number }> = {
  tamilnadu: {
    label: 'Tamil Nadu Focus',
    center: { lat: 10.95, lng: 78.75 },
    zoom: 7,
  },
  india: {
    label: 'All India',
    center: { lat: 20.5937, lng: 78.9629 },
    zoom: 5,
  },
  worldwide: {
    label: 'Worldwide',
    center: { lat: 12.0, lng: 42.0 },
    zoom: 2,
  },
};

export const IndustryMapPage: React.FC = () => {
  const { industryLocations } = useAppData();
  const [scope, setScope] = useState<MapScope>('tamilnadu');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | IndustryLocation['category']>('ALL');
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [mapTypeId, setMapTypeId] = useState<'hybrid' | 'satellite' | 'roadmap' | 'terrain'>('hybrid');
  const [selectedLoc, setSelectedLoc] = useState<IndustryLocation | null>(null);
  const [camera, setCamera] = useState(SCOPE_CONFIG.tamilnadu);
  const [visibleCount, setVisibleCount] = useState<number>(80);

  const handleScopeChange = (next: MapScope) => {
    setScope(next);
    setSelectedLoc(null);
    setVisibleCount(80);
    setCamera(SCOPE_CONFIG[next]);
  };

  const scopedLocations = useMemo(() => {
    if (scope === 'tamilnadu') {
      return industryLocations.filter((l) =>
        l.region.toLowerCase().includes('tamil nadu')
      );
    }
    if (scope === 'india') {
      return industryLocations.filter((l) => l.country.toLowerCase() === 'india');
    }
    return industryLocations;
  }, [industryLocations, scope]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedLocations.filter((l) => {
      if (categoryFilter !== 'ALL' && l.category !== categoryFilter) return false;
      if (
        q &&
        !l.company.toLowerCase().includes(q) &&
        !l.facility.toLowerCase().includes(q) &&
        !l.region.toLowerCase().includes(q) &&
        !l.country.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [scopedLocations, search, categoryFilter]);

  const handleFocusLocation = (loc: IndustryLocation) => {
    setSelectedLoc(loc);
    setCamera({ label: loc.company, center: { lat: loc.lat, lng: loc.lng }, zoom: 14 });
    if (viewMode === 'list') setViewMode('map');
  };

  const tnCount = industryLocations.filter((l) =>
    l.region.toLowerCase().includes('tamil nadu')
  ).length;
  const indiaCount = industryLocations.filter(
    (l) => l.country.toLowerCase() === 'india'
  ).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-7">
      {/* Header */}
      <div className="space-y-2 border-b border-slate-800 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">
          Powered by Google Maps Platform · Tamil Nadu · India · Worldwide
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-wide">
          INDUSTRY CONVEYOR MAP
        </h1>
        <p className="text-sm sm:text-base text-slate-300 max-w-3xl">
          Interactive Google Maps analysis highlighting major bulk conveyor-using companies across Tamil Nadu (Neyveli, Thoothukudi, Ennore, Salem, Ariyalur, Virudhunagar), India, and global mining/port hubs.
        </p>
      </div>

      {/* Scope Tabs (Tamil Nadu / India / Worldwide) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-2 p-1.5 rounded-xl bg-[#0b1629] border border-slate-800">
          <button
            type="button"
            onClick={() => handleScopeChange('tamilnadu')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              scope === 'tamilnadu'
                ? 'bg-orange-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <MapPin className="w-4 h-4" />
            Tamil Nadu ({tnCount})
          </button>
          <button
            type="button"
            onClick={() => handleScopeChange('india')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              scope === 'india'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Layers className="w-4 h-4" />
            India ({indiaCount})
          </button>
          <button
            type="button"
            onClick={() => handleScopeChange('worldwide')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              scope === 'worldwide'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Globe className="w-4 h-4" />
            Worldwide ({industryLocations.length})
          </button>
        </div>

        {/* Map Quality / Type Toggle */}
        <div className="inline-flex items-center gap-1.5 p-1 rounded-lg bg-[#0b1629] border border-slate-800 text-xs">
          {(['hybrid', 'satellite', 'roadmap', 'terrain'] as const).map((mt) => (
            <button
              key={mt}
              type="button"
              onClick={() => setMapTypeId(mt)}
              className={`px-3 py-1.5 rounded-md font-semibold capitalize cursor-pointer ${
                mapTypeId === mt
                  ? 'bg-slate-200 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {mt === 'satellite' ? 'Satellite HD' : mt}
            </button>
          ))}
        </div>
      </div>

      {/* Search, Category Filter & Map/List Switcher */}
      <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, plant, or district (e.g. Neyveli, Tuticorin, Salem)..."
            className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#091323] border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as typeof categoryFilter)}
          aria-label="Filter by industry"
          className="px-3.5 py-2.5 rounded-lg bg-[#091323] border border-slate-700 text-sm text-slate-200 focus:outline-none focus:border-sky-400"
        >
          <option value="ALL">All Industries</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#060d18] border border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              viewMode === 'map' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" /> Google Map
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              viewMode === 'list' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <List className="w-3.5 h-3.5" /> Directory ({filtered.length})
          </button>
        </div>
      </div>

      {/* Category Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(categoryFilter === cat ? 'ALL' : cat)}
            className={`inline-flex items-center gap-1.5 cursor-pointer transition-opacity ${
              categoryFilter === 'ALL' || categoryFilter === cat ? 'opacity-100' : 'opacity-40'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CATEGORY_COLORS[cat] }} />
            <span>{cat}</span>
          </button>
        ))}
      </div>

      {/* Map or List */}
      {viewMode === 'map' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8">
            <GoogleIndustryMap
              locations={filtered}
              selectedId={selectedLoc?.id ?? null}
              onSelect={(loc) => {
                setSelectedLoc(loc);
                if (loc) setCamera({ label: loc.company, center: { lat: loc.lat, lng: loc.lng }, zoom: 14 });
              }}
              center={camera.center}
              zoom={camera.zoom}
              heightClass="h-[560px]"
              mapTypeId={mapTypeId}
            />
          </div>

          <div className="lg:col-span-4 bg-[#0f1e35] border border-slate-800 rounded-xl p-5 space-y-4">
            {selectedLoc ? (
              <div className="space-y-4">
                <div className="space-y-1">
                  <span
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: CATEGORY_COLORS[selectedLoc.category] }}
                  >
                    {selectedLoc.category}
                  </span>
                  <h2 className="font-display text-2xl font-bold text-white">
                    {selectedLoc.company}
                  </h2>
                  <p className="text-sm text-slate-300">{selectedLoc.facility}</p>
                </div>

                <dl className="space-y-2.5 text-xs border-t border-slate-800 pt-3">
                  <div>
                    <dt className="text-slate-400">Region</dt>
                    <dd className="text-slate-100 mt-0.5">{selectedLoc.region}, {selectedLoc.country}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Coordinates</dt>
                    <dd className="font-mono text-slate-200 mt-0.5 tabular-nums">
                      {selectedLoc.lat.toFixed(4)}, {selectedLoc.lng.toFixed(4)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Conveyor Belt Usage</dt>
                    <dd className="text-slate-200 mt-0.5 leading-relaxed">{selectedLoc.conveyorApplication}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Status</dt>
                    <dd className="font-semibold text-orange-300 mt-0.5">{selectedLoc.verificationStatus}</dd>
                  </div>
                </dl>

                <div className="flex flex-col gap-2 pt-2">
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(
                      `${selectedLoc.company} ${selectedLoc.facility} conveyor belt`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs"
                  >
                    Search Company on Google
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${selectedLoc.lat},${selectedLoc.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-orange-500/50 text-orange-300 hover:bg-orange-500/15 font-semibold text-xs"
                  >
                    Open in Google Maps
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLoc(null);
                      setCamera(SCOPE_CONFIG[scope]);
                    }}
                    className="text-xs text-slate-400 hover:text-white pt-1 cursor-pointer"
                  >
                    ← Back to {SCOPE_CONFIG[scope].label} list
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <h2 className="font-display text-xl font-bold text-white">
                  {SCOPE_CONFIG[scope].label} Sites ({filtered.length})
                </h2>
                <p className="text-xs text-slate-400">
                  Select a marker on the map or choose a company below to inspect its conveyor application.
                </p>
                <div className="max-h-[410px] overflow-y-auto space-y-1.5 pr-1">
                  {filtered.slice(0, visibleCount).map((loc) => (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => handleFocusLocation(loc)}
                      className="w-full text-left px-3 py-2.5 rounded-lg bg-[#091323] hover:bg-slate-800/80 border border-slate-800/80 hover:border-sky-500/40 text-xs space-y-0.5 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white truncate">{loc.company}</span>
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: CATEGORY_COLORS[loc.category] }}
                        />
                      </div>
                      <p className="text-slate-400 truncate">{loc.facility}</p>
                      <p className="text-[11px] text-slate-500 truncate">{loc.region}</p>
                    </button>
                  ))}
                  {filtered.length > visibleCount && (
                    <button
                      type="button"
                      onClick={() => setVisibleCount((n) => n + 100)}
                      className="w-full py-2 mt-2 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-xs font-semibold text-sky-300 cursor-pointer"
                    >
                      Load more ({filtered.length - visibleCount} remaining)
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-[#0f1e35] border border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#091323] text-slate-400 text-xs border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-4">Facility</th>
                  <th className="py-3 px-4">Region / Country</th>
                  <th className="py-3 px-4">Industry</th>
                  <th className="py-3 px-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-200 text-xs">
                {filtered.slice(0, visibleCount).map((loc) => (
                  <tr key={loc.id} className="hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-semibold text-white">{loc.company}</td>
                    <td className="py-3 px-4 text-slate-300">{loc.facility}</td>
                    <td className="py-3 px-4 text-slate-400">{loc.region}, {loc.country}</td>
                    <td className="py-3 px-4 font-medium" style={{ color: CATEGORY_COLORS[loc.category] }}>
                      {loc.category}
                    </td>
                    <td className="py-3 px-4 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleFocusLocation(loc)}
                        className="text-sky-400 hover:text-sky-300 font-semibold cursor-pointer"
                      >
                        Pin on Map
                      </button>
                      <a
                        href={`https://www.google.com/search?q=${encodeURIComponent(
                          `${loc.company} ${loc.facility} conveyor belt`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-orange-300 hover:underline font-medium"
                      >
                        Google
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length > visibleCount && (
            <div className="p-4 border-t border-slate-800 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + 150)}
                className="px-5 py-2 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-xs font-semibold text-sky-300 cursor-pointer"
              >
                Show more ({filtered.length - visibleCount} remaining of {filtered.length})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
