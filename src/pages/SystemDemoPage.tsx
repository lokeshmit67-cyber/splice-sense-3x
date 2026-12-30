import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Columns2,
  Maximize2,
} from 'lucide-react';
import { Conveyor3DCanvas } from '../components/Conveyor3DCanvas';
import { useAppData } from '../context/AppDataContext';
import { CONDITION_META, SPLICE_DIAGRAM_IMG } from '../data/defaults';
import { ConveyorSize } from '../types';
import { classifyJointCondition } from '../utils/classification';

const TIER_OPTIONS: { id: ConveyorSize; label: string }[] = [
  { id: 'small', label: 'Small Conveyor' },
  { id: 'medium', label: 'Medium Conveyor' },
  { id: 'large', label: 'Large Conveyor' },
];

export const SystemDemoPage: React.FC = () => {
  const {
    sensors,
    conveyors,
    sizeThresholds,
    deteriorationLevel,
    setDeteriorationLevel,
    activeConveyorSize,
    setActiveConveyorSize,
    isAdmin,
  } = useAppData();

  const [viewLayout, setViewLayout] = useState<'dual' | 'conventional' | 'splicesense'>('dual');
  const [selectedSize, setSelectedSize] = useState<ConveyorSize>(activeConveyorSize);
  const [paused, setPaused] = useState(false);

  const activeThr = sizeThresholds[selectedSize];
  const tierSensors = useMemo(
    () => sensors.filter((s) => s.conveyorSize === selectedSize),
    [sensors, selectedSize]
  );
  const tierConveyors = useMemo(
    () => conveyors.filter((c) => c.size === selectedSize),
    [conveyors, selectedSize]
  );

  // Synced live deterioration value controlled by authorized editors; viewers see live readout
  const ratio = deteriorationLevel / 100;
  const vib = +(0.14 + ratio * activeThr.vibration.criticalMin * 1.12).toFixed(2);
  const freq = +(18 + ratio * activeThr.frequency.criticalMin * 1.02).toFixed(1);
  const amp = +(0.24 + ratio * activeThr.amplitude.criticalMin * 1.1).toFixed(2);
  const temp = +(29 + ratio * activeThr.temperature.criticalMin * 0.85).toFixed(1);
  const strain = +(activeThr.strainBaselineKn * (1 + ratio * 0.42)).toFixed(1);

  const evaluation = classifyJointCondition(
    { vibrationRms: vib, frequency: freq, amplitude: amp, temperature: temp, strainLoad: strain },
    activeThr
  );
  const condStyle = CONDITION_META[evaluation.level];

  const handleSizeSelect = (sz: ConveyorSize) => {
    setSelectedSize(sz);
    if (isAdmin) {
      setActiveConveyorSize(sz);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="space-y-2 border-b border-slate-800 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">
          Live Splice Lab · Dual 3D Comparison
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-wide">
          LIVE SPLICE LAB: WITH vs WITHOUT 3X
        </h1>
        <p className="text-sm sm:text-base text-slate-300 max-w-3xl">
          Smooth side-by-side 3D operation comparing a conventional unmonitored conveyor against a SpliceSense-3X sensor-equipped conveyor across Small, Medium, and Large industrial lines.
        </p>
      </div>

      {/* Controls: View Mode + Conveyor Tier */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewLayout('dual')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-semibold cursor-pointer ${
              viewLayout === 'dual'
                ? 'bg-sky-500 text-slate-950 border-sky-400'
                : 'bg-[#0f1e35] text-slate-200 border-slate-700 hover:border-sky-400'
            }`}
          >
            <Columns2 className="w-4 h-4" /> Side-by-Side Both
          </button>
          <button
            type="button"
            onClick={() => setViewLayout('conventional')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-semibold cursor-pointer ${
              viewLayout === 'conventional'
                ? 'bg-orange-500 text-slate-950 border-orange-400'
                : 'bg-[#0f1e35] text-slate-200 border-slate-700 hover:border-orange-400'
            }`}
          >
            <ShieldAlert className="w-4 h-4" /> Without SpliceSense-3X
          </button>
          <button
            type="button"
            onClick={() => setViewLayout('splicesense')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-semibold cursor-pointer ${
              viewLayout === 'splicesense'
                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                : 'bg-[#0f1e35] text-slate-200 border-slate-700 hover:border-emerald-400'
            }`}
          >
            <ShieldCheck className="w-4 h-4" /> With SpliceSense-3X
          </button>
        </div>

        {/* Small / Medium / Large Selector */}
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#091323] border border-slate-700 self-start">
          {TIER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSizeSelect(opt.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                selectedSize === opt.id
                  ? 'bg-orange-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3D Animation Stage(s) */}
      {viewLayout === 'dual' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-orange-400">
                <ShieldAlert className="w-4 h-4" /> WITHOUT SpliceSense-3X ({selectedSize.toUpperCase()})
              </span>
              <span className="text-xs font-mono text-slate-400">0 Sensors</span>
            </div>
            <Conveyor3DCanvas
              size={selectedSize}
              mode="conventional"
              deterioration={deteriorationLevel}
              showSensors={false}
              paused={paused}
              speedMultiplier={1 + ratio * 0.25}
              heightClass="h-[380px]"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-sky-400">
                <ShieldCheck className="w-4 h-4" /> WITH SpliceSense-3X ({selectedSize.toUpperCase()})
              </span>
              <span className={`text-xs font-mono font-semibold ${condStyle.text}`}>
                {tierSensors.length} Sensors · {evaluation.level}
              </span>
            </div>
            <Conveyor3DCanvas
              size={selectedSize}
              mode="splicesense"
              deterioration={deteriorationLevel}
              sensors={tierSensors}
              showSensors={true}
              paused={paused}
              speedMultiplier={1 + ratio * 0.25}
              heightClass="h-[380px]"
            />
          </div>
        </div>
      ) : (
        <Conveyor3DCanvas
          size={selectedSize}
          mode={viewLayout}
          deterioration={deteriorationLevel}
          sensors={tierSensors}
          showSensors={viewLayout === 'splicesense'}
          paused={paused}
          speedMultiplier={1 + ratio * 0.25}
          heightClass="h-[460px]"
        />
      )}

      {/* Deterioration Readout / Editor Control Dock */}
      <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center gap-6">
        <div className="flex-1 space-y-2.5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-white">
              Progressive Joint Deterioration Level
            </span>
            <span className="font-mono text-xl font-bold text-orange-400 tabular-nums">
              {deteriorationLevel}%
            </span>
          </div>

          {isAdmin ? (
            <input
              id="det-slider"
              type="range"
              min={0}
              max={100}
              value={deteriorationLevel}
              onChange={(e) => setDeteriorationLevel(Number(e.target.value))}
              className="w-full ss-range cursor-pointer"
              aria-label="Progressive Joint Deterioration Level"
            />
          ) : (
            <div className="h-3 w-full rounded-full bg-[#091323] border border-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${deteriorationLevel}%`,
                  backgroundColor: condStyle.hex,
                }}
              />
            </div>
          )}

          <div className="flex justify-between text-[11px] font-mono text-slate-400">
            <span>0% Normal</span>
            <span>30% Early</span>
            <span>58% Severe</span>
            <span>80–100% Critical</span>
          </div>
          <p className="text-xs font-mono text-slate-400">
            Active Tier: <span className="text-sky-300 uppercase">{selectedSize}</span> ·{' '}
            {tierConveyors.length} Conveyor{tierConveyors.length === 1 ? '' : 's'} ·{' '}
            {tierSensors.length} Sensor{tierSensors.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#091323] border border-slate-700 hover:border-sky-400 text-sm text-slate-100 cursor-pointer"
          >
            {paused ? <Play className="w-4 h-4 text-sky-400" /> : <Pause className="w-4 h-4 text-orange-400" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setDeteriorationLevel(16)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#091323] border border-slate-700 hover:border-slate-500 text-sm text-slate-100 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Baseline
            </button>
          )}
        </div>
      </div>

      {/* Live Sensor Cutaway Image Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-[#0b1629] border border-slate-800 rounded-2xl p-5 sm:p-6">
        <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-700">
          <img
            src={SPLICE_DIAGRAM_IMG}
            alt="SpliceSense-3X multi-sensor placement cutaway around conveyor belt joint"
            className="w-full h-72 object-cover"
          />
        </div>
        <div className="lg:col-span-6 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-400">
            <Maximize2 className="w-3.5 h-3.5" /> Multi-Sensor Splice Architecture
          </div>
          <h2 className="font-display text-3xl font-bold text-white">
            How SpliceSense-3X Detects Faults Before Failure
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            By instrumenting the splice pass zone with frame-mounted vibration accelerometers, thermal sensors, and tension/strain load cells, operators gain continuous early-stage warning—unlike conventional lines that rely solely on manual shutdown inspections.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className={`rounded-lg border p-3 ${condStyle.bg} ${condStyle.border}`}>
              <p className="text-[11px] text-slate-300">Stage</p>
              <p className={`font-display text-xl font-bold ${condStyle.text}`}>{evaluation.level}</p>
            </div>
            <div className="rounded-lg border border-slate-700 bg-[#091323] p-3">
              <p className="text-[11px] text-slate-400">Vibration</p>
              <p className="font-mono text-lg font-bold text-sky-400">{vib.toFixed(2)} g</p>
            </div>
            <div className="rounded-lg border border-slate-700 bg-[#091323] p-3">
              <p className="text-[11px] text-slate-400">Temperature</p>
              <p className="font-mono text-lg font-bold text-orange-400">{temp.toFixed(1)} °C</p>
            </div>
            <div className="rounded-lg border border-slate-700 bg-[#091323] p-3">
              <p className="text-[11px] text-slate-400">Load</p>
              <p className="font-mono text-lg font-bold text-emerald-400">{strain.toFixed(0)} kN</p>
            </div>
          </div>
        </div>
      </div>

      {/* Comparison Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#0f1e35] border border-orange-500/30 rounded-xl p-5 space-y-2">
          <h3 className="flex items-center gap-2 font-display text-xl font-bold text-orange-400">
            <AlertTriangle className="w-5 h-5" /> Without SpliceSense-3X
          </h3>
          <p className="text-sm text-slate-300 leading-relaxed">
            No real-time visibility into internal ply fatigue, heating, or harmonic spikes. Failures surface suddenly during loaded shifts, causing emergency downtime and safety exposure.
          </p>
        </div>
        <div className="bg-[#0f1e35] border border-sky-500/30 rounded-xl p-5 space-y-2">
          <h3 className="flex items-center gap-2 font-display text-xl font-bold text-sky-400">
            <CheckCircle2 className="w-5 h-5" /> With SpliceSense-3X
          </h3>
          <p className="text-sm text-slate-300 leading-relaxed">
            Gradual condition tracking from Normal → Early → Severe → Critical allows planned repair scheduling, lower unplanned downtime, and safer remote inspection.
          </p>
        </div>
      </div>
    </div>
  );
};
