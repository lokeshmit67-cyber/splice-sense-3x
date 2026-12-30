import React, { useMemo, useState } from 'react';
import {
  Activity,
  Calendar,
  Download,
  ExternalLink,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sliders,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppData } from '../context/AppDataContext';
import {
  BELT_MATERIALS,
  CONDITION_META,
  formatFullDate,
  formatFullDateTime,
} from '../data/defaults';
import { ConveyorSize, JointConditionLevel } from '../types';
import { DataExportModal } from '../components/DataExportModal';
import {
  GOOGLE_CALENDAR_URL,
  computeConveyorConditionSnapshot,
  generatePastRecordsForDate,
  getTodayIsoDate,
  parseIsoDateLocal,
} from '../utils/history';

export const LiveMonitoringPage: React.FC = () => {
  const {
    conveyors,
    sensors,
    sizeThresholds,
    activeConveyorSize,
    setActiveConveyorSize,
    controlMode,
    setControlMode,
    beltMaterialId,
    setBeltMaterialId,
    manualInputs,
    setManualInputs,
    saveManualInputsToCloud,
    applyPreset,
    restartAutoCycle,
    resetDemo,
    samples,
    latestSample,
    latestClassification,
    totalRecordCount,
    simDay,
    setSimDay,
    simRunning,
    startSim100,
    pauseSim100,
    nextSimDay,
    resetSim100,
    getConditionForDay,
    deteriorationLevel,
    setDeteriorationLevel,
    isAdmin,
  } = useAppData();

  const [exportOpen, setExportOpen] = useState(false);
  const todayIso = useMemo(() => getTodayIsoDate(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [focusedConveyorId, setFocusedConveyorId] = useState<string>('');

  const isPastView = selectedDate !== todayIso;

  const tierConveyors = useMemo(
    () => conveyors.filter((c) => c.size === activeConveyorSize),
    [conveyors, activeConveyorSize]
  );

  const selectedConveyor =
    tierConveyors.find((c) => c.id === focusedConveyorId) ||
    tierConveyors[0] ||
    conveyors[0];

  const tierSensors = useMemo(
    () => sensors.filter((s) => s.conveyorSize === activeConveyorSize),
    [sensors, activeConveyorSize]
  );

  const activeThr = sizeThresholds[activeConveyorSize];
  const selectedMaterial =
    BELT_MATERIALS.find((m) => m.id === beltMaterialId) || BELT_MATERIALS[0];
  const simCondition = getConditionForDay(simDay);
  const simCondMeta = CONDITION_META[simCondition];
  const liveCondMeta = CONDITION_META[latestClassification.level];

  // Per-conveyor individual joint condition breakdown (e.g., 7 conveyors -> 7 separate joints)
  const conveyorSnapshots = useMemo(
    () =>
      tierConveyors.map((conv, idx) => {
        const assignedSensors = sensors.filter(
          (s) => s.conveyorId === conv.id || (s.conveyorSize === conv.size && tierConveyors.length === 1)
        );
        const displaySensorCount =
          assignedSensors.length > 0
            ? assignedSensors.length
            : Math.max(1, Math.round(tierSensors.length / Math.max(1, tierConveyors.length)));
        const snap = computeConveyorConditionSnapshot(
          conv,
          idx,
          deteriorationLevel,
          activeThr,
          beltMaterialId
        );
        return {
          conveyor: conv,
          sensorCount: displaySensorCount,
          ...snap,
        };
      }),
    [tierConveyors, sensors, tierSensors.length, deteriorationLevel, activeThr, beltMaterialId]
  );

  // Smooth ascending joint life trend curve
  const curveData = useMemo(() => {
    const pts = [];
    for (let d = 1; d <= 100; d++) {
      const x = (d - 1) / 99;
      const score = +(6 + Math.pow(x, 1.48) * 90).toFixed(1);
      pts.push({ point: d, index: score });
    }
    return pts;
  }, []);

  const currentCurvePt = curveData[Math.max(0, Math.min(99, deteriorationLevel - 1))];

  // Past calendar deterministic illustrative history when user chooses a past date
  const pastRecords = useMemo(() => {
    if (!isPastView || !selectedConveyor) return [];
    return generatePastRecordsForDate(
      selectedDate,
      selectedConveyor,
      activeThr,
      beltMaterialId,
      14
    );
  }, [isPastView, selectedDate, selectedConveyor, activeThr, beltMaterialId]);

  const recentGraphSamples = useMemo(
    () => (isPastView ? [...pastRecords].reverse() : samples.slice(-28)),
    [isPastView, pastRecords, samples]
  );

  const tableRows = useMemo(
    () => (isPastView ? pastRecords : [...samples].reverse().slice(0, 40)),
    [isPastView, pastRecords, samples]
  );

  const handleSizeSwitch = (size: ConveyorSize) => {
    setActiveConveyorSize(size);
    setFocusedConveyorId('');
  };

  const commitManualChange = (next: typeof manualInputs) => {
    setManualInputs(next);
    if (isAdmin) {
      setControlMode('manual');
      void saveManualInputsToCloud(next);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-sky-400">
            {isPastView ? 'HISTORICAL DATA (ILLUSTRATIVE)' : 'SIMULATED DEMO DATA'} ·{' '}
            {formatFullDateTime()}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-wide">
            LIVE MONITORING DATA
          </h1>
          <p className="text-sm text-slate-300 max-w-3xl">
            Monitor individual conveyor lines, distinct splice joints, ongoing numbered records, and archived calendar history across Small, Medium, and Large tiers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExportOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          Export CSV / PDF
        </button>
      </div>

      {/* Tier Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(['small', 'medium', 'large'] as ConveyorSize[]).map((sz) => {
          const tConvs = conveyors.filter((c) => c.size === sz);
          const cnt = sensors.filter((s) => s.conveyorSize === sz).length;
          const active = activeConveyorSize === sz;
          const totalLen = tConvs.reduce((acc, c) => acc + c.lengthMeters, 0);
          return (
            <button
              key={sz}
              type="button"
              onClick={() => handleSizeSwitch(sz)}
              className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                active
                  ? 'bg-[#112440] border-sky-400 shadow-lg shadow-sky-950/50'
                  : 'bg-[#0b1629] border-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-sky-400 uppercase">
                  {sz} Tier
                </span>
                <span className="text-xs font-mono font-semibold text-orange-300">
                  {tConvs.length} Conveyor{tConvs.length === 1 ? '' : 's'}
                </span>
              </div>
              <p className="font-display text-lg font-bold text-white mt-1 truncate">
                {tConvs[0]?.name || `${sz.toUpperCase()} Conveyor Line`}
              </p>
              <p className="text-xs font-mono text-slate-400 mt-1">
                Total Length: {totalLen} m · Sensors: {cnt}
              </p>
            </button>
          );
        })}
      </div>

      {/* Active Conveyor Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">Active Conveyors</p>
          <p className="font-mono text-2xl font-bold text-white mt-0.5 tabular-nums">
            {conveyors.length}
          </p>
          <p className="text-[11px] text-slate-500">
            {tierConveyors.length} in {activeConveyorSize.toUpperCase()} tier
          </p>
        </div>
        <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">Active Sensors</p>
          <p className="font-mono text-2xl font-bold text-sky-400 mt-0.5 tabular-nums">
            {tierSensors.length}
          </p>
          <p className="text-[11px] text-slate-500">{activeConveyorSize.toUpperCase()} tier total</p>
        </div>
        <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">Selected Length</p>
          <p className="font-mono text-2xl font-bold text-orange-400 mt-0.5 tabular-nums">
            {selectedConveyor?.lengthMeters ?? 0} m
          </p>
          <p className="text-[11px] text-slate-500 truncate">{selectedConveyor?.name}</p>
        </div>
        <div className={`rounded-xl border p-4 ${liveCondMeta.bg} ${liveCondMeta.border}`}>
          <p className="text-xs text-slate-300">Current Condition</p>
          <p className={`font-display text-2xl font-bold mt-0.5 ${liveCondMeta.text}`}>
            {latestClassification.level}
          </p>
          <p className="text-[11px] font-mono text-slate-300 truncate">
            Record #{totalRecordCount}
          </p>
        </div>
      </div>

      {/* Individual Conveyor & Separate Joint Condition Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-display text-2xl font-bold text-white tracking-wide">
            CONVEYOR LINES &amp; INDIVIDUAL JOINT CONDITIONS ({conveyorSnapshots.length})
          </h2>
          <span className="text-xs font-mono text-slate-400">
            Click any conveyor line to inspect records
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {conveyorSnapshots.map((item) => {
            const cMeta = CONDITION_META[item.condition];
            const isFocused = selectedConveyor?.id === item.conveyor.id;
            return (
              <button
                key={item.conveyor.id}
                type="button"
                onClick={() => setFocusedConveyorId(item.conveyor.id)}
                className={`rounded-xl border p-4 text-left transition-all cursor-pointer space-y-2.5 ${
                  isFocused
                    ? 'bg-[#132847] border-sky-400 shadow-md shadow-sky-950/60'
                    : 'bg-[#0b1629] border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-white truncate">
                    {item.conveyor.name}
                  </span>
                  <span className={`font-mono text-[11px] font-bold ${cMeta.text}`}>
                    {item.condition}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>Joint: <strong className="text-sky-300">{item.jointId}</strong></span>
                  <span>{item.conveyor.lengthMeters} m · {item.sensorCount} Sensors</span>
                </div>

                <div className="h-1.5 w-full rounded-full bg-[#060d18] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${item.deteriorationPct}%`,
                      backgroundColor: cMeta.hex,
                    }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono text-slate-300 tabular-nums">
                  <span>{item.vibrationRms.toFixed(2)}g</span>
                  <span>{item.temperature.toFixed(1)}°C</span>
                  <span>{item.strainPctRated}% load</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION: Joint Life Condition (renamed cleanly — no "100-day" label) */}
      <section className="rounded-2xl border border-slate-800 bg-[#0b1629] p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Joint Life Condition
          </h2>
          <p className="text-sm text-slate-400">
            Gradual splice progression curve showing illustrative rule-based condition stages from Normal to Critical.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-700/80 bg-[#081222] p-4 space-y-1">
            <p className="text-xs text-slate-400">Wear index</p>
            <p className="font-display text-3xl font-bold text-white tabular-nums">
              {deteriorationLevel}%
            </p>
            <p className="text-xs text-slate-500">Current progression</p>
          </div>
          <div className={`rounded-xl border p-4 space-y-1 ${simCondMeta.bg} ${simCondMeta.border}`}>
            <p className="text-xs text-slate-300">Condition stage</p>
            <p className={`font-display text-3xl font-bold ${simCondMeta.text}`}>
              {latestClassification.level}
            </p>
            <p className="text-xs text-slate-300">Gradual rule-based stage</p>
          </div>
          <div className="rounded-xl border border-slate-700/80 bg-[#081222] p-4 space-y-1">
            <p className="text-xs text-slate-400">Live records</p>
            <p className="font-display text-3xl font-bold text-sky-400 tabular-nums">
              #{totalRecordCount}
            </p>
            <p className="text-xs text-slate-500">Continuous sequence</p>
          </div>
          <div className="rounded-xl border border-slate-700/80 bg-[#081222] p-4 space-y-1">
            <p className="text-xs text-slate-400">Active date</p>
            <p className="font-display text-2xl font-bold text-orange-300">
              {isPastView ? formatFullDate(parseIsoDateLocal(selectedDate)) : formatFullDate()}
            </p>
            <p className="text-xs text-slate-500">{isPastView ? 'Archived view' : 'Present stream'}</p>
          </div>
        </div>

        {/* Interactive Progression Controls strictly visible to authorized editors */}
        {isAdmin && (
          <div className="space-y-4 pt-2 border-t border-slate-800/80">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="life-range" className="text-slate-200 font-medium">
                  Set progression index
                </label>
                <span className="font-mono font-bold text-white tabular-nums">
                  {deteriorationLevel}%
                </span>
              </div>
              <input
                id="life-range"
                type="range"
                min={1}
                max={100}
                value={deteriorationLevel}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setSimDay(val);
                  setDeteriorationLevel(val);
                }}
                className="w-full ss-range cursor-pointer"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={startSim100}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm cursor-pointer"
              >
                <Play className="w-4 h-4" />
                Start progression
              </button>
              <button
                type="button"
                onClick={pauseSim100}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 bg-[#081222] hover:border-slate-500 text-slate-200 font-semibold text-sm cursor-pointer"
              >
                <Pause className="w-4 h-4" />
                Pause
              </button>
              <button
                type="button"
                onClick={nextSimDay}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 bg-[#081222] hover:border-slate-500 text-slate-200 font-semibold text-sm cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
                Advance step
              </button>
              <button
                type="button"
                onClick={resetSim100}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 bg-[#081222] hover:border-slate-500 text-slate-200 font-semibold text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reset baseline
              </button>
            </div>
            {simRunning && (
              <p className="text-xs text-cyan-300">
                Progressive trend advancing smoothly (Normal → Early → Severe → Critical).
              </p>
            )}
          </div>
        )}

        <div className="h-[220px] w-full rounded-xl border border-slate-800 bg-[#06101e] p-3">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={curveData} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
              <XAxis dataKey="point" stroke="#64748b" fontSize={11} tickLine={false} />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} domain={[0, 100]} />
              <Tooltip
                contentStyle={{ backgroundColor: '#091323', border: '1px solid #334155', fontSize: '12px' }}
                formatter={(v: unknown) => [`${v}%`, 'Degradation Index']}
                labelFormatter={(l) => `Condition Index ${l}%`}
              />
              <Line type="monotone" dataKey="index" stroke="#06b6d4" strokeWidth={3} dot={false} />
              {currentCurvePt && (
                <ReferenceDot
                  x={currentCurvePt.point}
                  y={currentCurvePt.index}
                  r={6}
                  fill="#f97316"
                  stroke="#fff"
                  strokeWidth={2}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Main Split: Left (Operating Settings / Read-Only Summary for Viewers) | Right (Graphs + Calendar History Table) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-5">
          {/* Operating Mode */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b1629] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-white">Mode</h3>
              <span className="text-xs font-mono font-semibold text-cyan-400 uppercase">
                {controlMode}
              </span>
            </div>

            {isAdmin ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setControlMode('automatic')}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
                    controlMode === 'automatic'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-[#081222] border border-slate-700 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  Automatic
                </button>
                <button
                  type="button"
                  onClick={() => setControlMode('manual')}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
                    controlMode === 'manual'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-[#081222] border border-slate-700 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  Manual
                </button>
                <button
                  type="button"
                  onClick={restartAutoCycle}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#081222] border border-slate-700 text-slate-200 hover:border-cyan-400 cursor-pointer"
                >
                  Restart cycle
                </button>
                <button
                  type="button"
                  onClick={resetDemo}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#081222] border border-red-500/40 text-red-300 hover:border-red-400 cursor-pointer"
                >
                  Reset record #
                </button>
              </div>
            ) : null}

            <p className="text-xs text-slate-400">
              {controlMode === 'automatic'
                ? `Automatic: continuous progression (${deteriorationLevel}%).`
                : 'Manual: telemetry reflects calibrated input readings.'}
            </p>
          </div>

          {/* Belt Material */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b1629] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-white">Belt material</h3>
              <span className="text-xs font-mono text-orange-300">{selectedMaterial.shortLabel}</span>
            </div>

            {isAdmin && (
              <div className="flex flex-wrap gap-2">
                {BELT_MATERIALS.map((mat) => (
                  <button
                    key={mat.id}
                    type="button"
                    onClick={() => setBeltMaterialId(mat.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer border ${
                      beltMaterialId === mat.id
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                        : 'bg-[#081222] border-slate-700 text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    {mat.shortLabel}
                  </button>
                ))}
              </div>
            )}

            <p className="text-xs text-slate-400 leading-relaxed">{selectedMaterial.specNote}</p>
          </div>

          {/* Inputs & Readings (Editable strictly for authorized editors; crisp read-only panel for viewers) */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b1629] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <h3 className="font-display text-xl font-bold text-white">
                {isAdmin ? 'Inputs and readings' : 'Current operating readings'}
              </h3>
            </div>

            {isAdmin ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {(['NORMAL', 'EARLY', 'SEVERE', 'CRITICAL'] as JointConditionLevel[]).map(
                    (stage) => (
                      <button
                        key={stage}
                        type="button"
                        onClick={() => {
                          setControlMode('manual');
                          applyPreset(stage);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-700 bg-[#081222] hover:border-cyan-400 text-slate-100 cursor-pointer"
                      >
                        Preset: {stage.charAt(0) + stage.slice(1).toLowerCase()}
                      </button>
                    )
                  )}
                </div>

                <div className="space-y-3.5 text-sm">
                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-300">Pulley diameter</span>
                      <span className="font-mono text-white font-semibold tabular-nums">
                        {manualInputs.pulleyDiameterM.toFixed(2)} m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={1.2}
                      step={0.05}
                      value={manualInputs.pulleyDiameterM}
                      onChange={(e) =>
                        commitManualChange({ ...manualInputs, pulleyDiameterM: Number(e.target.value) })
                      }
                      className="w-full ss-range cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-300">Belt speed</span>
                      <span className="font-mono text-white font-semibold tabular-nums">
                        {manualInputs.beltSpeedMps.toFixed(2)} m/s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={6.5}
                      step={0.1}
                      value={manualInputs.beltSpeedMps}
                      onChange={(e) =>
                        commitManualChange({ ...manualInputs, beltSpeedMps: Number(e.target.value) })
                      }
                      className="w-full ss-range cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-300">Temp rise over ambient</span>
                      <span className="font-mono text-white font-semibold tabular-nums">
                        {manualInputs.tempRiseC} °C
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={65}
                      step={1}
                      value={manualInputs.tempRiseC}
                      onChange={(e) =>
                        commitManualChange({ ...manualInputs, tempRiseC: Number(e.target.value) })
                      }
                      className="w-full ss-range cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-300">Vibration RMS</span>
                      <span className="font-mono text-white font-semibold tabular-nums">
                        {manualInputs.vibrationRms.toFixed(2)} g
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={1.25}
                      step={0.01}
                      value={manualInputs.vibrationRms}
                      onChange={(e) =>
                        commitManualChange({ ...manualInputs, vibrationRms: Number(e.target.value) })
                      }
                      className="w-full ss-range cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-300">Dominant freq</span>
                      <span className="font-mono text-white font-semibold tabular-nums">
                        {manualInputs.frequencyHz} Hz
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={110}
                      step={1}
                      value={manualInputs.frequencyHz}
                      onChange={(e) =>
                        commitManualChange({ ...manualInputs, frequencyHz: Number(e.target.value) })
                      }
                      className="w-full ss-range cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-300">Vibration amplitude</span>
                      <span className="font-mono text-white font-semibold tabular-nums">
                        {manualInputs.amplitudeG.toFixed(2)} g
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1.8}
                      step={0.01}
                      value={manualInputs.amplitudeG}
                      onChange={(e) =>
                        commitManualChange({ ...manualInputs, amplitudeG: Number(e.target.value) })
                      }
                      className="w-full ss-range cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-300">Strain / load</span>
                      <span className="font-mono text-white font-semibold tabular-nums">
                        {manualInputs.strainPctRated} % rated
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={1}
                      value={manualInputs.strainPctRated}
                      onChange={(e) =>
                        commitManualChange({ ...manualInputs, strainPctRated: Number(e.target.value) })
                      }
                      className="w-full ss-range cursor-pointer"
                    />
                  </label>
                </div>
              </>
            ) : (
              <dl className="divide-y divide-slate-800/80 text-sm">
                {[
                  { label: 'Pulley diameter', value: `${latestSample.pulleyDiameterM.toFixed(2)} m` },
                  { label: 'Belt speed', value: `${latestSample.beltSpeedMps.toFixed(2)} m/s` },
                  { label: 'Temperature', value: `${latestSample.temperature.toFixed(1)} °C` },
                  { label: 'Vibration RMS', value: `${latestSample.vibrationRms.toFixed(2)} g` },
                  { label: 'Dominant freq', value: `${latestSample.frequency.toFixed(1)} Hz` },
                  { label: 'Vibration amplitude', value: `${latestSample.amplitude.toFixed(2)} g` },
                  { label: 'Strain / load', value: `${latestSample.strainPctRated}% rated` },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-400">{row.label}</dt>
                    <dd className="font-mono font-semibold text-white tabular-nums">{row.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>

        {/* Right Column: Graphs + Calendar History Selector + Continuous Records Table */}
        <div className="lg:col-span-7 space-y-6">
          {/* 2x2 Key Parameter Graphs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-800 bg-[#0b1629] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Vibration RMS (g)</span>
                <span className="font-mono text-sky-400 font-bold">
                  {(isPastView ? pastRecords[0]?.vibrationRms ?? 0 : latestSample.vibrationRms).toFixed(2)} g
                </span>
              </div>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={recentGraphSamples}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                    <XAxis dataKey="timeLabel" hide />
                    <YAxis stroke="#64748b" fontSize={10} width={32} />
                    <Tooltip contentStyle={{ backgroundColor: '#091323', border: '1px solid #334155', fontSize: '11px' }} />
                    <Area type="monotone" dataKey="vibrationRms" stroke="#0ea5e9" fill="#0ea5e9" fillOpacity={0.18} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0b1629] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Temperature (°C)</span>
                <span className="font-mono text-orange-400 font-bold">
                  {(isPastView ? pastRecords[0]?.temperature ?? 0 : latestSample.temperature).toFixed(1)} °C
                </span>
              </div>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={recentGraphSamples}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                    <XAxis dataKey="timeLabel" hide />
                    <YAxis stroke="#64748b" fontSize={10} width={32} />
                    <Tooltip contentStyle={{ backgroundColor: '#091323', border: '1px solid #334155', fontSize: '11px' }} />
                    <Area type="monotone" dataKey="temperature" stroke="#f97316" fill="#f97316" fillOpacity={0.18} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0b1629] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Dominant Frequency (Hz)</span>
                <span className="font-mono text-cyan-400 font-bold">
                  {(isPastView ? pastRecords[0]?.frequency ?? 0 : latestSample.frequency).toFixed(1)} Hz
                </span>
              </div>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={recentGraphSamples}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                    <XAxis dataKey="timeLabel" hide />
                    <YAxis stroke="#64748b" fontSize={10} width={32} />
                    <Tooltip contentStyle={{ backgroundColor: '#091323', border: '1px solid #334155', fontSize: '11px' }} />
                    <Line type="monotone" dataKey="frequency" stroke="#06b6d4" strokeWidth={2} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0b1629] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Strain / Load (% rated)</span>
                <span className="font-mono text-emerald-400 font-bold">
                  {isPastView ? pastRecords[0]?.strainPctRated ?? 0 : latestSample.strainPctRated}%
                </span>
              </div>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={recentGraphSamples}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                    <XAxis dataKey="timeLabel" hide />
                    <YAxis stroke="#64748b" fontSize={10} width={32} domain={[0, 100]} />
                    <Tooltip contentStyle={{ backgroundColor: '#091323', border: '1px solid #334155', fontSize: '11px' }} />
                    <Area type="monotone" dataKey="strainPctRated" stroke="#10b981" fill="#10b981" fillOpacity={0.18} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Calendar Archive Picker + Google Calendar Link */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b1629] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400">
                <Calendar className="w-4 h-4" />
                Date Lookup:
              </span>
              <input
                type="date"
                max={todayIso}
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value || todayIso)}
                className="px-3 py-1.5 rounded-lg bg-[#081222] border border-slate-700 text-xs font-mono text-slate-100"
                aria-label="Select calendar date for monitoring records"
              />
              {isPastView && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayIso)}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs cursor-pointer"
                >
                  Back to Present
                </button>
              )}
            </div>

            <a
              href={GOOGLE_CALENDAR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-300 hover:text-orange-200 underline-offset-4 hover:underline"
            >
              Open Google Calendar <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Continuous Records Table */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b1629] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                <h3 className="font-display text-lg font-bold text-white">
                  {isPastView
                    ? `Past Archive · ${formatFullDate(parseIsoDateLocal(selectedDate))} (${tableRows.length} sample records)`
                    : `Present Stream · #${totalRecordCount} total records`}
                </h3>
              </div>
              <span className="text-xs font-mono text-slate-400">{selectedConveyor?.name}</span>
            </div>

            <div className="max-h-[430px] overflow-y-auto overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="sticky top-0 bg-[#081222] text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Date &amp; Time</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Material</th>
                    <th className="py-2.5 px-3 text-right">Temp °C</th>
                    <th className="py-2.5 px-3 text-right">RMS g</th>
                    <th className="py-2.5 px-3 text-right">Freq Hz</th>
                    <th className="py-2.5 px-3 text-right">Load %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-slate-200 tabular-nums">
                  {tableRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-800/35">
                      <td className="py-2.5 px-3 font-mono text-slate-400">#{row.recordNumber}</td>
                      <td className="py-2.5 px-3 font-mono whitespace-nowrap text-slate-300">
                        {row.fullDateTimeLabel}
                      </td>
                      <td className={`py-2.5 px-3 font-semibold ${CONDITION_META[row.condition].text}`}>
                        {row.condition.charAt(0) + row.condition.slice(1).toLowerCase()}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">{row.beltMaterial}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{row.temperature.toFixed(1)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{row.vibrationRms.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{Math.round(row.frequency)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{row.strainPctRated}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <DataExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
    </div>
  );
};
