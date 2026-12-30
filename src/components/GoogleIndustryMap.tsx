import React, { useEffect, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin } from 'lucide-react';
import { IndustryLocation } from '../types';

interface GoogleIndustryMapProps {
  locations: IndustryLocation[];
  selectedId?: string | null;
  onSelect?: (loc: IndustryLocation | null) => void;
  center: { lat: number; lng: number };
  zoom: number;
  heightClass?: string;
  mapTypeId?: 'roadmap' | 'hybrid' | 'satellite' | 'terrain';
}

const CATEGORY_COLORS: Record<IndustryLocation['category'], string> = {
  Mining: '#f97316',
  'Steel manufacturing': '#0284c7',
  Cement: '#f59e0b',
  'Power plants': '#ef4444',
  Ports: '#10b981',
  'Material handling': '#06b6d4',
};

function MapCameraController({
  center,
  zoom,
}: {
  center: { lat: number; lng: number };
  zoom: number;
}) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo(center);
    map.setZoom(zoom);
  }, [map, center.lat, center.lng, zoom]);
  return null;
}

export const GoogleIndustryMap: React.FC<GoogleIndustryMapProps> = ({
  locations,
  selectedId,
  onSelect,
  center,
  zoom,
  heightClass = 'h-[420px]',
  mapTypeId = 'hybrid',
}) => {
  const [internalSelected, setInternalSelected] = useState<IndustryLocation | null>(null);
  const activeLoc =
    selectedId !== undefined
      ? locations.find((l) => l.id === selectedId) || null
      : internalSelected;

  const hasApiKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

  const handleMarkerClick = (loc: IndustryLocation) => {
    setInternalSelected(loc);
    onSelect?.(loc);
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

  return (
    <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-800/90 relative`}>
      <GoogleMap
        defaultCenter={center}
        defaultZoom={zoom}
        mapId="DEMO_MAP_ID"
        mapTypeId={mapTypeId}
        gestureHandling="cooperative"
        streetViewControl={false}
        fullscreenControl={true}
        mapTypeControl={true}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <MapCameraController center={center} zoom={zoom} />

        {locations.map((loc) => {
          const pinColor = CATEGORY_COLORS[loc.category] || '#0ea5e9';
          const isSelected = activeLoc?.id === loc.id;
          return (
            <AdvancedMarker
              key={loc.id}
              position={{ lat: loc.lat, lng: loc.lng }}
              title={`${loc.company} — ${loc.facility}`}
              onClick={() => handleMarkerClick(loc)}
              zIndex={isSelected ? 20 : 1}
            >
              <Pin
                background={pinColor}
                borderColor={isSelected ? '#ffffff' : '#0f172a'}
                glyphColor="#ffffff"
                scale={isSelected ? 1.25 : 1.0}
              />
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
    </div>
  );
};
