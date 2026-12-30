import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import { Activity, ExternalLink, MapPin } from 'lucide-react';
import { IndustryLocation } from '../types';

interface GoogleIndustryMapProps {
  locations: IndustryLocation[];
  selectedId?: string | null;
  onSelect?: (loc: IndustryLocation | null) => void;
  center: { lat: number; lng: number };
  zoom: number;
  heightClass?: string;
  mapTypeId?: 'roadmap' | 'hybrid' | 'satellite' | 'terrain';
  installedMarkerMode?: boolean;
}

const CATEGORY_COLORS: Record<IndustryLocation['category'], string> = {
  Mining: '#f97316',
  'Steel manufacturing': '#0284c7',
  Cement: '#f59e0b',
  'Power plants': '#ef4444',
  Ports: '#10b981',
  'Material handling': '#06b6d4',
};

interface ClusterPoint {
  key: string;
  lat: number;
  lng: number;
  count: number;
  items: IndustryLocation[];
  color: string;
}

interface MapBoundsLike {
  getNorthEast: () => { lat: () => number; lng: () => number };
  getSouthWest: () => { lat: () => number; lng: () => number };
}

function MapCameraController({
  center,
  zoom,
  onViewportChange,
}: {
  center: { lat: number; lng: number };
  zoom: number;
  onViewportChange: (z: number, bounds: MapBoundsLike | null) => void;
}) {
  const map = useMap();
  const lastTargetRef = useRef('');

  useEffect(() => {
    if (!map) return;
    const key = `${center.lat.toFixed(4)}:${center.lng.toFixed(4)}:${zoom}`;
    if (key !== lastTargetRef.current) {
      lastTargetRef.current = key;
      map.panTo(center);
      map.setZoom(zoom);
    }
  }, [map, center.lat, center.lng, zoom]);

  useEffect(() => {
    if (!map) return;
    const listener = map.addListener('idle', () => {
      onViewportChange(map.getZoom() ?? zoom, map.getBounds() ?? null);
    });
    return () => {
      listener.remove();
    };
  }, [map, onViewportChange, zoom]);

  return null;
}

function ClusterMarkerBadge({
  cluster,
  onZoomIn,
}: {
  cluster: ClusterPoint;
  onZoomIn: (lat: number, lng: number) => void;
}) {
  const sizePx = cluster.count >= 200 ? 48 : cluster.count >= 50 ? 42 : cluster.count >= 15 ? 36 : 30;
  return (
    <AdvancedMarker
      position={{ lat: cluster.lat, lng: cluster.lng }}
      title={`${cluster.count} industrial facilities — click to zoom in`}
      onClick={() => onZoomIn(cluster.lat, cluster.lng)}
      zIndex={10}
    >
      <div
        className="rounded-full flex items-center justify-center font-mono font-bold text-white shadow-xl border-2 border-white/90 transition-transform hover:scale-110 cursor-pointer select-none"
        style={{
          width: `${sizePx}px`,
          height: `${sizePx}px`,
          backgroundColor: cluster.color,
          fontSize: cluster.count >= 100 ? '11px' : '12px',
        }}
      >
        {cluster.count}
      </div>
    </AdvancedMarker>
  );
}

export const GoogleIndustryMap: React.FC<GoogleIndustryMapProps> = ({
  locations,
  selectedId,
  onSelect,
  center,
  zoom,
  heightClass = 'h-[420px]',
  mapTypeId = 'hybrid',
  installedMarkerMode = false,
}) => {
  const [internalSelected, setInternalSelected] = useState<IndustryLocation | null>(null);
  const [currentZoom, setCurrentZoom] = useState<number>(zoom);
  const [viewportBounds, setViewportBounds] = useState<MapBoundsLike | null>(null);
  const [overrideCam, setOverrideCam] = useState<{ center: { lat: number; lng: number }; zoom: number } | null>(null);

  const map = useMap();

  useEffect(() => {
    setOverrideCam(null);
    setCurrentZoom(zoom);
  }, [center.lat, center.lng, zoom]);

  const activeLoc =
    selectedId !== undefined
      ? locations.find((l) => l.id === selectedId) || null
      : internalSelected;

  const hasApiKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

  const handleViewportChange = useCallback(
    (z: number, bounds: MapBoundsLike | null) => {
      setCurrentZoom(z);
      setViewportBounds(bounds);
    },
    []
  );

  // Filter to current viewport with a generous padding so panning stays smooth
  const inView = useMemo(() => {
    if (!viewportBounds || locations.length <= 150) return locations;
    const ne = viewportBounds.getNorthEast();
    const sw = viewportBounds.getSouthWest();
    const latPad = Math.max(2, (ne.lat() - sw.lat()) * 0.25);
    const lngPad = Math.max(2, Math.abs(ne.lng() - sw.lng()) * 0.25);
    const wraps = sw.lng() > ne.lng();
    return locations.filter((l) => {
      if (l.lat < sw.lat() - latPad || l.lat > ne.lat() + latPad) return false;
      if (!wraps && (l.lng < sw.lng() - lngPad || l.lng > ne.lng() + lngPad)) return false;
      return true;
    });
  }, [locations, viewportBounds]);

  // Grid-cluster when showing >90 sites in view so zooming stays ultra-crisp and fast
  const { singles, clusters } = useMemo(() => {
    if (inView.length <= 90 || currentZoom >= 10) {
      return { singles: inView.slice(0, 180), clusters: [] as ClusterPoint[] };
    }

    const cellDeg =
      currentZoom <= 2
        ? 14
        : currentZoom <= 3
          ? 9
          : currentZoom <= 4
            ? 5.5
            : currentZoom <= 5
              ? 3.4
              : currentZoom <= 6
                ? 2.0
                : currentZoom <= 7
                  ? 1.15
                  : currentZoom <= 8
                    ? 0.55
                    : 0.25;

    const grid = new globalThis.Map<string, IndustryLocation[]>();
    for (const loc of inView) {
      const gx = Math.floor(loc.lat / cellDeg);
      const gy = Math.floor(loc.lng / cellDeg);
      const key = `${gx}:${gy}`;
      const bucket = grid.get(key);
      if (bucket) bucket.push(loc);
      else grid.set(key, [loc]);
    }

    const outSingles: IndustryLocation[] = [];
    const outClusters: ClusterPoint[] = [];

    grid.forEach((items, key) => {
      if (items.length === 1) {
        outSingles.push(items[0]);
        return;
      }
      let latSum = 0;
      let lngSum = 0;
      const catCounts: Record<string, number> = {};
      for (const it of items) {
        latSum += it.lat;
        lngSum += it.lng;
        catCounts[it.category] = (catCounts[it.category] || 0) + 1;
      }
      let topCat: IndustryLocation['category'] = items[0].category;
      let maxCnt = 0;
      for (const [cat, cnt] of Object.entries(catCounts)) {
        if (cnt > maxCnt) {
          maxCnt = cnt;
          topCat = cat as IndustryLocation['category'];
        }
      }
      outClusters.push({
        key,
        lat: latSum / items.length,
        lng: lngSum / items.length,
        count: items.length,
        items,
        color: CATEGORY_COLORS[topCat] || '#0ea5e9',
      });
    });

    return { singles: outSingles, clusters: outClusters };
  }, [inView, currentZoom]);

  const handleMarkerClick = (loc: IndustryLocation) => {
    setInternalSelected(loc);
    onSelect?.(loc);
  };

  const handleClusterClick = (lat: number, lng: number) => {
    const nextZoom = Math.min(18, (currentZoom || zoom) + 2);
    if (map) {
      map.panTo({ lat, lng });
      map.setZoom(nextZoom);
    } else {
      setOverrideCam({ center: { lat, lng }, zoom: nextZoom });
    }
  };

  if (!hasApiKey) {
    return (
      <div
        className={`w-full ${heightClass} rounded-xl border border-slate-800 bg-[#0b1628] flex flex-col items-center justify-center p-6 text-center gap-3`}
      >
        <MapPin className="w-8 h-8 text-sky-400" />
        <p className="text-sm font-semibold text-white">Google Maps Key Not Loaded</p>
        <p className="text-xs text-slate-400 max-w-md">
          Restart the preview after provisioning VITE_GOOGLE_MAPS_API_KEY to render interactive Google Maps markers for Tamil Nadu, India, and global conveyor facilities.
        </p>
      </div>
    );
  }

  const effectiveCenter = overrideCam?.center ?? center;
  const effectiveZoom = overrideCam?.zoom ?? zoom;

  return (
    <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-800/90 relative`}>
      <GoogleMap
        defaultCenter={center}
        defaultZoom={zoom}
        minZoom={2}
        maxZoom={20}
        tilt={0}
        mapId="DEMO_MAP_ID"
        mapTypeId={mapTypeId}
        gestureHandling="greedy"
        streetViewControl={false}
        fullscreenControl={true}
        zoomControl={true}
        scaleControl={true}
        mapTypeControl={true}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <MapCameraController
          center={effectiveCenter}
          zoom={effectiveZoom}
          onViewportChange={handleViewportChange}
        />

        {clusters.map((cluster) => (
          <ClusterMarkerBadge
            key={cluster.key}
            cluster={cluster}
            onZoomIn={handleClusterClick}
          />
        ))}

        {singles.map((loc) => {
          const pinColor = CATEGORY_COLORS[loc.category] || '#0ea5e9';
          const isSelected = activeLoc?.id === loc.id;
          return (
            <AdvancedMarker
              key={loc.id}
              position={{ lat: loc.lat, lng: loc.lng }}
              title={
                installedMarkerMode
                  ? `SpliceSense-3X Installed · ${loc.company} — ${loc.facility}`
                  : `${loc.company} — ${loc.facility}`
              }
              onClick={() => handleMarkerClick(loc)}
              zIndex={isSelected ? 30 : 2}
            >
              {installedMarkerMode ? (
                <div
                  className={`relative flex items-center justify-center rounded-lg border-2 shadow-lg transition-transform hover:scale-115 cursor-pointer ${
                    isSelected ? 'scale-125 border-white' : 'border-orange-400'
                  }`}
                  style={{
                    width: '28px',
                    height: '28px',
                    background: 'linear-gradient(135deg, #0ea5e9 0%, #0369a1 65%, #f97316 100%)',
                  }}
                >
                  <Activity className="w-3.5 h-3.5 text-white drop-shadow" strokeWidth={2.6} />
                  <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-emerald-400 border border-[#060d18]" />
                </div>
              ) : (
                <Pin
                  background={pinColor}
                  borderColor={isSelected ? '#ffffff' : '#0f172a'}
                  glyphColor="#ffffff"
                  scale={isSelected ? 1.25 : 0.92}
                />
              )}
            </AdvancedMarker>
          );
        })}

        {activeLoc && (
          <InfoWindow
            position={{ lat: activeLoc.lat, lng: activeLoc.lng }}
            onCloseClick={() => {
              setInternalSelected(null);
              onSelect?.(null);
            }}
            maxWidth={300}
          >
            <div className="text-slate-900 p-1 space-y-1.5 font-sans">
              {installedMarkerMode && (
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-sky-600 text-white text-[10px] font-bold uppercase tracking-wide">
                  <Activity className="w-3 h-3 text-orange-300" />
                  SpliceSense-3X Installed
                </div>
              )}
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
                {activeLoc.category}
              </div>
              <div className="text-sm font-bold leading-snug">{activeLoc.company}</div>
              <div className="text-xs font-medium text-slate-700">{activeLoc.facility}</div>
              <div className="text-[11px] text-slate-600">
                {activeLoc.region}, {activeLoc.country}
              </div>
              <p className="text-[11px] text-slate-700 leading-relaxed pt-1 border-t border-slate-200">
                {activeLoc.conveyorApplication}
              </p>
              <div className="flex items-center justify-between gap-2 pt-1.5">
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(
                    `${activeLoc.company} ${activeLoc.facility} conveyor belt`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline"
                >
                  Search Google
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${activeLoc.lat},${activeLoc.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:underline"
                >
                  Open in Google Maps
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Compact Zoom / Render Indicator */}
      <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-[#060d18]/85 border border-slate-700/70 text-[11px] font-mono text-slate-300">
        Zoom {Math.round(currentZoom)} · {locations.length} sites
        {clusters.length > 0 ? ' (click clusters for HD zoom)' : ''}
      </div>
    </div>
  );
};
