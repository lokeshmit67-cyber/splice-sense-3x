import React, { useState } from 'react';
import { Download, HeartPulse, Trash2, ArrowRight } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { CONDITION_META, formatFullDate } from '../data/defaults';
import { DataExportModal } from '../components/DataExportModal';
import { CONDITION_RANK } from '../utils/history';

function formatDuration(totalSec: number): string {
  const sInt = Math.floor(totalSec);
  const h = Math.floor(sInt / 3600);
  const m = Math.floor((sInt % 3600) / 60);
  const s = sInt % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export const HealthPulsePage: React.FC = () => {
  const {
    latestSample,
    latestClassification,
    alerts,
    clearAlerts,
    monitoringDurationSec,
    deteriorationLevel,
    setDeteriorationLevel,
    isAdmin,
  } = useAppData();
  const [exportOpen, setExportOpen] = useState(false);

  const meta = CONDITION_META[latestClassification.level];
  const todayStr = formatFullDate();
  const currRank = CONDITION_RANK[latestClassification.level];

  const gradualStages = [
    { label: 'Step 1', time: todayStr, level: 'NORMAL' as const, note: 'Steady-state baseline' },
    { label: 'Step 2', time: todayStr, level: 'EARLY' as const, note: 'Initial drift rising' },
    { label: 'Step 3', time: todayStr, level: 'SEVERE' as const, note: 'Sustained heat & shock' },
    { label: 'Step 4', time: todayStr, level: 'CRITICAL' as const, note: 'Plan controlled LOTO' },
  ];

  // Ensure displayed alerts remain sorted in strict chronological monotonic transition order
  const orderedAlerts = [...alerts].sort((a, b) => b.timestamp - a.timestamp);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-sky-400">
            PULSE COMMAND · {latestSample.fullDateTimeLabel}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-wide">
            PULSE COMMAND RADAR
          </h1>
          <p className="text-sm text-slate-300">
            Continuous pulse radar tracking gradual splice transitions: Normal → Early → Severe → Critical.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExportOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          Export Pulse Log
        </button>
      </div>

      {/* Main Health Pulse Radar + Live Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 bg-[#0f1e35] border border-slate-800 rounded-xl p-8 flex flex-col items-center justify-center space-y-6">
          <div className="relative h-56 w-56 flex items-center justify-center">
            <span
              className="animate-pulse-wave absolute inset-0 rounded-full border-2"
              style={{ borderColor: meta.hex }}
              aria-hidden="true"
            />
            <span
              className="animate-pulse-wave-delayed absolute inset-4 rounded-full border"
              style={{ borderColor: meta.hex }}
              aria-hidden="true"
            />
            <div
              className="relative z-10 h-44 w-44 rounded-full border-4 bg-[#060d18] flex flex-col items-center justify-center text-center p-4"
              style={{ borderColor: meta.hex }}
            >
              <HeartPulse className="w-8 h-8 mb-1" style={{ color: meta.hex }} />
              <span className={`font-display text-3xl font-bold tracking-wider ${meta.text}`}>
                {latestClassification.level}
              </span>
              <span className="text-[10px] font-mono text-slate-400 mt-1 tabular-nums">
                {latestSample.dateLabel}
              </span>
              <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                {latestSample.timeLabel}
              </span>
            </div>
          </div>

          <div className="w-full space-y-2 pt-2 border-t border-slate-800">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Deterioration Level</span>
              <span className="font-mono font-bold text-orange-300 tabular-nums">
                {deteriorationLevel}%
              </span>
            </div>
            {isAdmin ? (
              <input
                type="range"
                min={0}
                max={100}
                value={deteriorationLevel}
                onChange={(e) => setDeteriorationLevel(Number(e.target.value))}
                className="w-full ss-range cursor-pointer"
                aria-label="Adjust gradual deterioration stage"
              />
            ) : (
              <div className="h-2.5 w-full rounded-full bg-[#091323] border border-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${deteriorationLevel}%`, backgroundColor: meta.hex }}
                />
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Vibration RMS</p>
              <p className="font-mono text-2xl font-semibold text-sky-400 tabular-nums mt-1">
                {latestSample.vibrationRms.toFixed(2)} g
              </p>
            </div>
            <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Frequency</p>
              <p className="font-mono text-2xl font-semibold text-white tabular-nums mt-1">
                {latestSample.frequency.toFixed(1)} Hz
              </p>
            </div>
            <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Amplitude</p>
              <p className="font-mono text-2xl font-semibold text-sky-300 tabular-nums mt-1">
                {latestSample.amplitude.toFixed(2)} g
              </p>
            </div>
            <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Temperature</p>
              <p className="font-mono text-2xl font-semibold text-orange-400 tabular-nums mt-1">
                {latestSample.temperature.toFixed(1)} °C
              </p>
            </div>
            <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Strain / Load</p>
              <p className="font-mono text-2xl font-semibold text-emerald-400 tabular-nums mt-1">
                {latestSample.strainPctRated}%
              </p>
            </div>
            <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-400">Session Duration</p>
              <p className="font-mono text-2xl font-semibold text-white tabular-nums mt-1">
                {formatDuration(monitoringDurationSec)}
              </p>
            </div>
          </div>

          <div className={`rounded-xl border p-5 space-y-1.5 ${meta.bg} ${meta.border}`}>
            <p className="text-xs font-semibold text-slate-200">Current Guidance</p>
            <p className="text-sm text-white leading-relaxed">
              {latestClassification.recommendedAction}
            </p>
          </div>
        </div>
      </div>

      {/* Gradual Alert Transition Sequence */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-white tracking-wide">
          GRADUAL ALERT TRANSITION SEQUENCE
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
          {gradualStages.map((pt, i) => {
            const st = CONDITION_META[pt.level];
            const isReached = i <= currRank;
            const isCurrent = i === currRank;
            return (
              <div key={pt.level} className="flex items-center gap-2">
                <div
                  className={`flex-1 rounded-xl border p-4 space-y-1.5 transition-all ${
                    isCurrent
                      ? `${st.bg} ${st.border} ring-1 ring-white/25`
                      : isReached
                        ? `${st.bg} ${st.border}`
                        : 'bg-[#091323] border-slate-800 opacity-65'
                  }`}
                >
                  <p className="font-mono text-[11px] text-slate-300 tabular-nums">
                    {pt.label} · {pt.time}
                  </p>
                  <p className={`font-display text-2xl font-bold ${isReached ? st.text : 'text-slate-500'}`}>
                    {pt.level}
                  </p>
                  <p className="text-xs text-slate-300">{pt.note}</p>
                </div>
                {i < gradualStages.length - 1 && (
                  <ArrowRight className="hidden lg:block w-4 h-4 text-slate-500 shrink-0" />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Monotonic Alert History Table */}
      <section className="bg-[#0f1e35] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-white tracking-wide">
            Alert Transition History ({orderedAlerts.length})
          </h2>
          {isAdmin && orderedAlerts.length > 0 && (
            <button
              type="button"
              onClick={clearAlerts}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-red-400 text-xs text-slate-300 hover:text-red-300 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Log
            </button>
          )}
        </div>

        {orderedAlerts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No condition transitions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#091323] text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Transition</th>
                  <th className="py-3 px-4">Triggered Parameter</th>
                  <th className="py-3 px-4 text-right">Vib / Temp / Load</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-200">
                {orderedAlerts.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap tabular-nums">
                      {a.fullDateTimeLabel || `${a.dateLabel}, ${a.timeLabel}`}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="text-slate-400 font-mono text-[11px] mr-1.5">
                        {a.previousCondition !== a.condition ? `${a.previousCondition} → ` : ''}
                      </span>
                      <span className={`font-semibold ${CONDITION_META[a.condition].text}`}>
                        {a.condition}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-200">{a.triggeredParameter}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap text-slate-300">
                      {a.vibrationRms.toFixed(2)}g · {a.temperature.toFixed(1)}°C · {a.strainLoad.toFixed(1)}kN
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <DataExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
    </div>
  );
};
