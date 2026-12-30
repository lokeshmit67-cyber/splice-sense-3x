import React, { useMemo, useState } from 'react';
import { Box, Layers, MapPin, Radio, Thermometer, Gauge, Waves, X, ShieldCheck } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { Conveyor3DCanvas } from '../components/Conveyor3DCanvas';
import { useAppData } from '../context/AppDataContext';
import {
  CONVEYOR_LARGE_IMG,
  CONVEYOR_MEDIUM_IMG,
  CONVEYOR_SMALL_IMG,
  SENSOR_META,
} from '../data/defaults';
import { ConveyorSize, SensorConfig } from '../types';

const SIZE_CARDS: {
  size: ConveyorSize;
  code: string;
  title: string;
  image: string;
  counts: string;
  total: string;
  desc: string;
}[] = [
  {
    size: 'small',
    code: 'CV-S01',
    title: 'Small Industry Conveyor Setup',
    image: CONVEYOR_SMALL_IMG,
    counts: '1 Vibration · 1 Temp · 1 Strain',
    total: '3 sensors',
    desc: 'Compact in-plant transfer belt monitoring a single primary splice zone.',
  },
  {
    size: 'medium',
    code: 'CV-M02',
    title: 'Medium Industry Conveyor Setup',
    image: CONVEYOR_MEDIUM_IMG,
    counts: '2 Vibration · 2 Temp · 2 Strain',
    total: '6 sensors',
    desc: 'Elevated gallery and silo feed line with dual-zone redundant splice coverage.',
  },
  {
    size: 'large',
    code: 'CV-L03',
    title: 'Large Industry Conveyor Setup',
    image: CONVEYOR_LARGE_IMG,
    counts: '3 Vibration · 3 Temp · 3 Strain',
    total: '9 sensors',
    desc: 'Overland mining corridor deploying distributed multi-frame splice diagnostics.',
  },
];

export const SpliceSensePage: React.FC = () => {
  const {
    conveyors,
    sensors,
    sizeThresholds,
    activeConveyorSize,
    setActiveConveyorSize,
    deteriorationLevel,
    samples,
    latestSample,
  } = useAppData();

  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [selectedSensor, setSelectedSensor] = useState<SensorConfig | null>(null);

  const activeConveyor = useMemo(
    () => conveyors.find((c) => c.size === activeConveyorSize) || conveyors[0],
    [conveyors, activeConveyorSize]
  );

  const activeSensors = useMemo(
    () => sensors.filter((s) => s.conveyorSize === activeConveyorSize),
    [sensors, activeConveyorSize]
  );

  const activeThr = sizeThresholds[activeConveyorSize];

  const getSensorReading = (s: SensorConfig) => {
    const hash = s.sensorId.charCodeAt(s.sensorId.length - 1) % 5;
    const micro = (hash - 2) * 0.02;
    if (s.type === 'vibration') return +(latestSample.vibrationRms + micro).toFixed(2);
    if (s.type === 'temperature') return +(latestSample.temperature + micro * 15).toFixed(1);
    return +(latestSample.strainLoad + micro * 25).toFixed(1);
  };

  const historyChartData = useMemo(() => {
    if (!selectedSensor) return [];
    return samples.slice(-20).map((pt) => ({
      time: pt.timeLabel,
      value:
        selectedSensor.type === 'vibration'
          ? pt.vibrationRms
          : selectedSensor.type === 'temperature'
            ? pt.temperature
            : pt.strainLoad,
    }));
  }, [selectedSensor, samples]);

  const SensorIcon = ({ type }: { type: SensorConfig['type'] }) => {
    if (type === 'vibration') return <Waves className="w-4 h-4 text-sky-400" />;
    if (type === 'temperature') return <Thermometer className="w-4 h-4 text-orange-400" />;
    return <Gauge className="w-4 h-4 text-emerald-400" />;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="space-y-2 border-b border-slate-800 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">
          Modular Industry Conveyor Tiers · Calibrated Sensor Ranges
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-wide">
          SPLICESENSE-3X SYSTEM SETUPS
        </h1>
        <p className="text-sm sm:text-base text-slate-300 max-w-3xl">
          Choose between Small, Medium, and Large industry conveyor system setups. Each tier maintains its own smooth 3D simulation, dynamic sensor array, conveyor count, length, and calibrated sensor threshold range.
        </p>
      </div>

      {/* 3 Split Tier Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {SIZE_CARDS.map((card) => {
          const active = activeConveyorSize === card.size;
          const tierConvs = conveyors.filter((c) => c.size === card.size);
          const conv = tierConvs[0];
          const tierSensors = sensors.filter((s) => s.conveyorSize === card.size);
          const count = tierSensors.length;
          const vibCount = tierSensors.filter((s) => s.type === 'vibration').length;
          const tmpCount = tierSensors.filter((s) => s.type === 'temperature').length;
          const strCount = tierSensors.filter((s) => s.type === 'strain').length;
          const thr = sizeThresholds[card.size];
          return (
            <button
              key={card.size}
              type="button"
              onClick={() => {
                setActiveConveyorSize(card.size);
                setSelectedSensor(null);
              }}
              className={`group rounded-xl overflow-hidden border text-left transition-all cursor-pointer flex flex-col ${
                active
                  ? 'border-sky-400 bg-[#122540] shadow-lg shadow-sky-900/30'
                  : 'border-slate-800 bg-[#0f1e35] hover:border-slate-600'
              }`}
            >
              <div className="relative h-44 w-full overflow-hidden bg-[#060d18]">
                <img
                  src={card.image}
                  alt={card.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#060d18]/92 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs font-mono">
                  <span className="text-sky-300 font-bold">{tierConvs.length} Line{tierConvs.length === 1 ? '' : 's'}</span>
                  <span className={active ? 'text-orange-300 font-bold' : 'text-slate-200'}>
                    {count} Sensors · {conv?.lengthMeters ?? 0} m
                  </span>
                </div>
              </div>
              <div className="p-5 space-y-2.5 flex-1">
                <h2 className="font-display text-xl font-bold text-white">{card.title}</h2>
                <p className="text-xs font-mono text-sky-300">
                  {vibCount} Vibration · {tmpCount} Temp · {strCount} Strain
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">{card.desc}</p>
                <div className="pt-2 border-t border-slate-800/80 grid grid-cols-3 gap-2 text-[11px] font-mono text-slate-300">
                  <div>
                    <span className="text-slate-500 block">Vib Crit</span>
                    <span className="text-sky-400">{thr.vibration.criticalMin}g</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Temp Crit</span>
                    <span className="text-orange-400">{thr.temperature.criticalMin}°C</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Baseline</span>
                    <span className="text-emerald-400">{thr.strainBaselineKn}kN</span>
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Tier Sensor Range Summary (Read-only for viewers) */}
      <div className="bg-[#0b1629] border border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <ShieldCheck className="w-4 h-4" />
            Calibrated Threshold Ranges for {activeConveyorSize.toUpperCase()} Setup
          </div>
          <p className="text-xs font-mono text-slate-300">
            Vib: {activeThr.vibration.earlyMin}/{activeThr.vibration.severeMin}/{activeThr.vibration.criticalMin} g ·{' '}
            Freq: {activeThr.frequency.earlyMin}/{activeThr.frequency.severeMin}/{activeThr.frequency.criticalMin} Hz ·{' '}
            Temp: {activeThr.temperature.earlyMin}/{activeThr.temperature.severeMin}/{activeThr.temperature.criticalMin} °C ·{' '}
            Strain Base: {activeThr.strainBaselineKn} kN
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#060d18] border border-slate-800 shrink-0 self-start">
          <button
            type="button"
            onClick={() => setViewMode('3d')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === '3d' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            3D Smooth Animation
          </button>
          <button
            type="button"
            onClick={() => setViewMode('2d')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === '2d' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            2D Layout
          </button>
        </div>
      </div>

      {/* Main Visualization */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={selectedSensor ? 'lg:col-span-8' : 'lg:col-span-12'}>
          {viewMode === '3d' ? (
            <Conveyor3DCanvas
              size={activeConveyorSize}
              mode="splicesense"
              deterioration={deteriorationLevel}
              sensors={activeSensors}
              selectedSensorId={selectedSensor?.id || null}
              onSelectSensor={(s) => setSelectedSensor(s)}
              showSensors={true}
              heightClass="h-[440px]"
            />
          ) : (
            <div className="w-full h-[440px] bg-[#07101d] border border-slate-800 rounded-xl p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-mono text-sky-400">
                  2D PLAN VIEW — {activeConveyor?.name} ({activeConveyor?.lengthMeters} m)
                </span>
                <span>Click any sensor node to inspect</span>
              </div>

              <svg viewBox="0 0 900 260" className="w-full h-full max-h-[300px]" aria-label="2D Conveyor Sensor Schematic">
                {Array.from({ length: 18 }).map((_, i) => (
                  <line key={`vg-${i}`} x1={i * 50} y1={0} x2={i * 50} y2={260} stroke="rgba(56,189,248,0.06)" />
                ))}
                {Array.from({ length: 6 }).map((_, i) => (
                  <line key={`hg-${i}`} x1={0} y1={i * 50} x2={900} y2={i * 50} stroke="rgba(56,189,248,0.06)" />
                ))}
                <circle cx="80" cy="130" r="34" fill="#1e293b" stroke="#94a3b8" strokeWidth="3" />
                <text x="80" y="185" textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="JetBrains Mono">
                  TAIL PULLEY
                </text>
                <circle cx="820" cy="130" r="38" fill="#0c4a6e" stroke="#f97316" strokeWidth="3" />
                <text x="820" y="188" textAnchor="middle" fill="#fb923c" fontSize="11" fontFamily="JetBrains Mono">
                  DRIVE PULLEY
                </text>
                <rect x="80" y="96" width="740" height="68" rx="6" fill="#0f1e35" stroke="#334155" strokeWidth="2" />
                <rect x="420" y="92" width="60" height="76" fill="rgba(249,115,22,0.18)" stroke="#f97316" strokeWidth="2" strokeDasharray="4 3" />
                <text x="450" y="210" textAnchor="middle" fill="#fb923c" fontSize="11" fontFamily="JetBrains Mono">
                  PRIMARY SPLICE ZONE
                </text>
                {activeSensors.map((s) => {
                  const x = 110 + s.positionRatio * 680;
                  const y = s.side === 'left' ? 62 : s.side === 'right' ? 198 : 130;
                  const color = SENSOR_META[s.type].hex;
                  const isSel = selectedSensor?.id === s.id;
                  return (
                    <g key={s.id} onClick={() => setSelectedSensor(s)} className="cursor-pointer">
                      <line x1={x} y1={130} x2={x} y2={y} stroke={color} strokeWidth="1.5" strokeDasharray="3 3" opacity="0.7" />
                      <circle cx={x} cy={y} r={isSel ? 18 : 14} fill="#091323" stroke={color} strokeWidth={isSel ? 3.5 : 2} />
                      <circle cx={x} cy={y} r="5" fill={color} />
                      <text x={x} y={s.side === 'left' ? y - 22 : s.side === 'right' ? y + 28 : y - 22} textAnchor="middle" fill="#e2e8f0" fontSize="10" fontFamily="JetBrains Mono">
                        {s.sensorId}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="flex flex-wrap items-center gap-6 text-xs text-slate-300 border-t border-slate-800/80 pt-3">
                <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-sky-400" />Vibration</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-orange-400" />Temperature</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-emerald-400" />Strain / Load</span>
              </div>
            </div>
          )}
        </div>

        {selectedSensor && (
          <div className="lg:col-span-4 bg-[#0f1e35] border border-sky-500/40 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <SensorIcon type={selectedSensor.type} />
                  <span className="font-mono text-lg font-bold text-white">{selectedSensor.sensorId}</span>
                </div>
                <p className="text-xs text-slate-400">{SENSOR_META[selectedSensor.type].label}</p>
              </div>
              <button type="button" onClick={() => setSelectedSensor(null)} className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#091323] border border-slate-800 rounded-lg p-4 flex items-baseline justify-between">
              <span className="text-xs text-slate-400">Current (Simulated)</span>
              <span className="font-mono text-3xl font-semibold text-white tabular-nums">
                {getSensorReading(selectedSensor)} <span className="text-sm text-slate-400">{selectedSensor.unit}</span>
              </span>
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-3 border-b border-slate-800/80 pb-2">
                <dt className="text-slate-400 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> Location</dt>
                <dd className="text-slate-200 text-right">{selectedSensor.location}</dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-slate-800/80 pb-2">
                <dt className="text-slate-400 flex items-center gap-1.5"><Radio className="w-3.5 h-3.5" /> Status</dt>
                <dd className="text-emerald-400 font-medium">{selectedSensor.status}</dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-slate-800/80 pb-2">
                <dt className="text-slate-400">Timestamp</dt>
                <dd className="font-mono text-slate-200 tabular-nums">{latestSample.fullDateTimeLabel}</dd>
              </div>
            </dl>
            <div className="h-28 w-full bg-[#091323] border border-slate-800 rounded-lg p-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={historyChartData}>
                  <YAxis domain={['auto', 'auto']} hide />
                  <Tooltip contentStyle={{ backgroundColor: '#060d18', border: '1px solid rgba(148,163,184,0.2)', fontSize: '11px' }} />
                  <Line type="monotone" dataKey="value" stroke={SENSOR_META[selectedSensor.type].hex} strokeWidth={2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Sensor Inventory */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-white tracking-wide">
          ACTIVE SENSOR NODES ({activeSensors.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeSensors.map((s) => {
            const meta = SENSOR_META[s.type];
            const isSel = selectedSensor?.id === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSensor(s)}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-2 ${
                  isSel ? `${meta.bgSoft} ${meta.border}` : 'bg-[#0f1e35] border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-mono font-semibold text-white text-sm">
                    <SensorIcon type={s.type} />
                    {s.sensorId}
                  </span>
                  <span className="text-xs font-medium text-emerald-400">{s.status}</span>
                </div>
                <p className="text-xs text-slate-400">{s.location}</p>
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-xs text-slate-500">{meta.label}</span>
                  <span className="font-mono text-lg font-semibold text-white tabular-nums">
                    {getSensorReading(s)} <span className="text-xs text-slate-400">{s.unit}</span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
