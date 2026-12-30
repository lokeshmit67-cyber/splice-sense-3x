import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, ArrowRight, Activity, Thermometer, Gauge, Waves } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { CONDITION_META, formatFullDateTime } from '../data/defaults';
import { JointConditionLevel } from '../types';
import { CONDITION_RANK } from '../utils/history';

export const JointConditionPage: React.FC = () => {
  const {
    thresholds,
    activeConveyorSize,
    latestSample,
    latestClassification,
    deteriorationLevel,
  } = useAppData();

  const level = latestClassification.level;
  const activeStyle = CONDITION_META[level];
  const stageIdx = CONDITION_RANK[level];

  const stages: {
    index: number;
    level: JointConditionLevel;
    vib: string;
    freq: string;
    amp: string;
    temp: string;
    strain: string;
    tag: string;
  }[] = useMemo(
    () => [
      {
        index: 1,
        level: 'NORMAL',
        vib: `< ${thresholds.vibration.earlyMin.toFixed(2)} g`,
        freq: `< ${thresholds.frequency.earlyMin} Hz`,
        amp: `< ${thresholds.amplitude.earlyMin.toFixed(2)} g`,
        temp: `< ${thresholds.temperature.earlyMin} °C`,
        strain: `< ${thresholds.strainEarlyPct}%`,
        tag: 'Baseline',
      },
      {
        index: 2,
        level: 'EARLY',
        vib: `${thresholds.vibration.earlyMin.toFixed(2)}–${thresholds.vibration.severeMin.toFixed(2)} g`,
        freq: `${thresholds.frequency.earlyMin}–${thresholds.frequency.severeMin} Hz`,
        amp: `${thresholds.amplitude.earlyMin.toFixed(2)}–${thresholds.amplitude.severeMin.toFixed(2)} g`,
        temp: `${thresholds.temperature.earlyMin}–${thresholds.temperature.severeMin} °C`,
        strain: `${thresholds.strainEarlyPct}–${thresholds.strainSeverePct}%`,
        tag: 'Drift',
      },
      {
        index: 3,
        level: 'SEVERE',
        vib: `${thresholds.vibration.severeMin.toFixed(2)}–${thresholds.vibration.criticalMin.toFixed(2)} g`,
        freq: `${thresholds.frequency.severeMin}–${thresholds.frequency.criticalMin} Hz`,
        amp: `${thresholds.amplitude.severeMin.toFixed(2)}–${thresholds.amplitude.criticalMin.toFixed(2)} g`,
        temp: `${thresholds.temperature.severeMin}–${thresholds.temperature.criticalMin} °C`,
        strain: `${thresholds.strainSeverePct}–${thresholds.strainCriticalPct}%`,
        tag: 'Elevated',
      },
      {
        index: 4,
        level: 'CRITICAL',
        vib: `> ${thresholds.vibration.criticalMin.toFixed(2)} g`,
        freq: `> ${thresholds.frequency.criticalMin} Hz`,
        amp: `> ${thresholds.amplitude.criticalMin.toFixed(2)} g`,
        temp: `> ${thresholds.temperature.criticalMin} °C`,
        strain: `> ${thresholds.strainCriticalPct}%`,
        tag: 'Stop / LOTO',
      },
    ],
    [thresholds]
  );

  // Normalized live bars against critical threshold
  const metrics = [
    {
      label: 'Vibration RMS',
      value: `${latestSample.vibrationRms.toFixed(2)} g`,
      pct: Math.min(100, (latestSample.vibrationRms / Math.max(0.1, thresholds.vibration.criticalMin * 1.25)) * 100),
      color: '#0ea5e9',
      limit: `${thresholds.vibration.criticalMin.toFixed(2)} g`,
      icon: Waves,
    },
    {
      label: 'Frequency',
      value: `${latestSample.frequency.toFixed(1)} Hz`,
      pct: Math.min(100, (latestSample.frequency / Math.max(1, thresholds.frequency.criticalMin * 1.2)) * 100),
      color: '#38bdf8',
      limit: `${thresholds.frequency.criticalMin} Hz`,
      icon: Activity,
    },
    {
      label: 'Temperature',
      value: `${latestSample.temperature.toFixed(1)} °C`,
      pct: Math.min(100, (latestSample.temperature / Math.max(1, thresholds.temperature.criticalMin * 1.25)) * 100),
      color: '#f97316',
      limit: `${thresholds.temperature.criticalMin} °C`,
      icon: Thermometer,
    },
    {
      label: 'Strain / Load',
      value: `${latestSample.strainLoad.toFixed(1)} kN`,
      pct: Math.min(100, latestSample.strainPctRated),
      color: '#10b981',
      limit: `${thresholds.strainBaselineKn} kN base`,
      icon: Gauge,
    },
  ];

  // Animated conveyor splice pass speed and seam gap reflect real-time wear
  const passDuration = level === 'CRITICAL' ? '2.4s' : level === 'SEVERE' ? '3.1s' : level === 'EARLY' ? '4s' : '5s';
  const seamOpacity = 0.25 + stageIdx * 0.22;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-800 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-mono text-sky-400">
            {activeConveyorSize.toUpperCase()} TIER · {formatFullDateTime(new Date(latestSample.timestamp))}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-wide">
            JOINT CONDITION MONITOR
          </h1>
        </div>
        <div className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-xl border ${activeStyle.bg} ${activeStyle.border}`}>
          {level === 'NORMAL' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          ) : (
            <AlertTriangle className={`w-5 h-5 ${activeStyle.text}`} />
          )}
          <span className={`font-display text-2xl font-bold tracking-wider ${activeStyle.text}`}>
            {level}
          </span>
          <span className="font-mono text-xs text-slate-300 tabular-nums">
            {deteriorationLevel}%
          </span>
        </div>
      </div>

      {/* Animated Splice Joint Visual + Live Parameter Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#07101d] p-5 flex flex-col justify-between space-y-4 overflow-hidden">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-sky-400 font-semibold">ANIMATED SPLICE PASS</span>
            <span className={activeStyle.text}>STAGE {stageIdx + 1} / 4 · {level}</span>
          </div>

          {/* Animated SVG Belt Splice */}
          <div className="relative rounded-xl border border-slate-800/90 bg-[#050b14] overflow-hidden p-3">
            <svg viewBox="0 0 720 190" className="w-full h-44" aria-label="Animated conveyor belt splice condition diagram">
              <defs>
                <radialGradient id="heatGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor={activeStyle.hex} stopOpacity={seamOpacity} />
                  <stop offset="100%" stopColor={activeStyle.hex} stopOpacity="0" />
                </radialGradient>
                <clipPath id="beltClip">
                  <rect x="65" y="64" width="590" height="58" rx="6" />
                </clipPath>
              </defs>

              {/* Idler rollers */}
              {[130, 245, 360, 475, 590].map((cx) => (
                <circle key={cx} cx={cx} cy="134" r="10" fill="#1e293b" stroke="#475569" strokeWidth="2" />
              ))}

              {/* Tail & Drive pulleys */}
              <circle cx="65" cy="95" r="32" fill="#0f172a" stroke="#64748b" strokeWidth="3" />
              <circle cx="65" cy="95" r="8" fill="#94a3b8" />
              <circle cx="655" cy="95" r="32" fill="#0c4a6e" stroke="#f97316" strokeWidth="3" />
              <circle cx="655" cy="95" r="8" fill="#fb923c" />

              {/* Belt strip */}
              <rect x="65" y="64" width="590" height="58" rx="6" fill="#182234" stroke="#334155" strokeWidth="2" />

              {/* Moving splice joint block inside clipped belt */}
              <g clipPath="url(#beltClip)">
                <g>
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    from="-80 0"
                    to="680 0"
                    dur={passDuration}
                    repeatCount="indefinite"
                  />
                  {/* Thermal / wear glow halo */}
                  <ellipse cx="40" cy="93" rx="68" ry="38" fill="url(#heatGlow)" />
                  {/* Splice body */}
                  <rect
                    x="6"
                    y="64"
                    width="68"
                    height="58"
                    fill={activeStyle.hex}
                    fillOpacity="0.32"
                    stroke={activeStyle.hex}
                    strokeWidth="2.5"
                  />
                  {/* Finger-splice diagonal seams */}
                  <line x1="20" y1="64" x2="36" y2="122" stroke="#f8fafc" strokeWidth="2" strokeOpacity="0.85" />
                  <line x1="36" y1="64" x2="52" y2="122" stroke="#f8fafc" strokeWidth="2" strokeOpacity="0.85" />
                  <line x1="52" y1="64" x2="66" y2="122" stroke="#f8fafc" strokeWidth="2" strokeOpacity="0.85" />
                  {/* Micro crack indicator on SEVERE / CRITICAL */}
                  {stageIdx >= 2 && (
                    <path
                      d="M28 74 L35 90 L30 105 L38 118"
                      fill="none"
                      stroke="#fef08a"
                      strokeWidth="2.2"
                    />
                  )}
                </g>
              </g>

              {/* Fixed Overhead Sensor Gate */}
              <rect x="336" y="20" width="48" height="22" rx="4" fill="#0f1e35" stroke="#0ea5e9" strokeWidth="2" />
              <line x1="360" y1="42" x2="360" y2="64" stroke="#0ea5e9" strokeWidth="2" strokeDasharray="3 3" />
              <text x="360" y="34" textAnchor="middle" fill="#38bdf8" fontSize="9" fontFamily="JetBrains Mono">
                3X NODE
              </text>

              {/* Labels */}
              <text x="65" y="168" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="JetBrains Mono">TAIL</text>
              <text x="655" y="168" textAnchor="middle" fill="#fb923c" fontSize="10" fontFamily="JetBrains Mono">DRIVE</text>
              <text x="360" y="168" textAnchor="middle" fill="#64748b" fontSize="10" fontFamily="JetBrains Mono">
                BELT {latestSample.beltSpeedMps.toFixed(1)} m/s · {latestSample.beltMaterial}
              </text>
            </svg>
          </div>

          {/* 4-Stage Gradual Sequence Indicator */}
          <div className="grid grid-cols-4 gap-2">
            {stages.map((st, idx) => {
              const m = CONDITION_META[st.level];
              const reached = idx <= stageIdx;
              const isCurr = idx === stageIdx;
              return (
                <div
                  key={st.level}
                  className={`rounded-lg border px-2.5 py-2 text-center transition-all ${
                    isCurr
                      ? `${m.bg} ${m.border} ring-1 ring-white/25`
                      : reached
                        ? 'bg-[#0f1e35] border-slate-700'
                        : 'bg-[#060d18] border-slate-800/70 opacity-60'
                  }`}
                >
                  <p className={`font-display text-base font-bold ${reached ? m.text : 'text-slate-500'}`}>
                    {st.level}
                  </p>
                  <p className="text-[10px] font-mono text-slate-400">{st.tag}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Data-first Live Metric Gauges */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0f1e35] p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-white tracking-wide">
              LIVE READINGS
            </h2>
            <span className="font-mono text-xs text-slate-400">
              #{latestSample.recordNumber}
            </span>
          </div>

          <div className="space-y-4">
            {metrics.map((m) => {
              const Icon = m.icon;
              return (
                <div key={m.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
                      <Icon className="w-3.5 h-3.5" style={{ color: m.color }} />
                      {m.label}
                    </span>
                    <span className="font-mono text-sm font-bold text-white tabular-nums">
                      {m.value}{' '}
                      <span className="text-[11px] font-normal text-slate-400">/ {m.limit}</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#091323] overflow-hidden border border-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${m.pct}%`, backgroundColor: m.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-800 text-xs font-mono">
            <div className="rounded-lg bg-[#091323] border border-slate-800 px-3 py-2">
              <span className="text-slate-500 block text-[10px]">AMPLITUDE</span>
              <span className="text-sky-300 font-bold">{latestSample.amplitude.toFixed(2)} g</span>
            </div>
            <div className="rounded-lg bg-[#091323] border border-slate-800 px-3 py-2">
              <span className="text-slate-500 block text-[10px]">STRAIN DEV</span>
              <span className="text-emerald-400 font-bold">{latestSample.strainDeviationPct.toFixed(1)}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Gradual Stage Threshold Data Matrix (Concise, Data-First) */}
      <section className="rounded-2xl border border-slate-800 bg-[#0f1e35] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-bold text-white tracking-wide">
            STAGE THRESHOLD MATRIX ({activeConveyorSize.toUpperCase()})
          </h2>
          <div className="hidden sm:flex items-center gap-1 text-[11px] font-mono text-slate-400">
            <span>NORMAL</span>
            <ArrowRight className="w-3 h-3" />
            <span>EARLY</span>
            <ArrowRight className="w-3 h-3" />
            <span>SEVERE</span>
            <ArrowRight className="w-3 h-3" />
            <span>CRITICAL</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#091323] text-slate-400 border-b border-slate-800 font-mono">
              <tr>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">Vibration</th>
                <th className="py-3 px-4">Frequency</th>
                <th className="py-3 px-4">Amplitude</th>
                <th className="py-3 px-4">Temperature</th>
                <th className="py-3 px-4">Strain Dev</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
              {stages.map((st) => {
                const m = CONDITION_META[st.level];
                const isCurr = level === st.level;
                return (
                  <tr
                    key={st.level}
                    className={isCurr ? `${m.bg} font-semibold` : 'hover:bg-slate-800/35'}
                  >
                    <td className={`py-3.5 px-4 font-display text-lg font-bold ${m.text}`}>
                      {st.level}
                    </td>
                    <td className="py-3.5 px-4 text-sky-300">{st.vib}</td>
                    <td className="py-3.5 px-4 text-slate-200">{st.freq}</td>
                    <td className="py-3.5 px-4 text-sky-200">{st.amp}</td>
                    <td className="py-3.5 px-4 text-orange-300">{st.temp}</td>
                    <td className="py-3.5 px-4 text-emerald-300">{st.strain}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
