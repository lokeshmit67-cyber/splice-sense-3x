import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, X } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { ConveyorSize, JointConditionLevel } from '../types';
import { buildExportRows, exportRowsToCSV, exportRowsToPDF } from '../utils/exportData';

interface DataExportModalProps {
  open: boolean;
  onClose: () => void;
}

export const DataExportModal: React.FC<DataExportModalProps> = ({ open, onClose }) => {
  const { samples, sensors } = useAppData();
  const [conveyorFilter, setConveyorFilter] = useState<'ALL' | ConveyorSize>('ALL');
  const [conditionFilter, setConditionFilter] = useState<'ALL' | JointConditionLevel>('ALL');
  const [sensorIdFilter, setSensorIdFilter] = useState('ALL');
  const [windowMinutes, setWindowMinutes] = useState<'ALL' | '1' | '5' | '15' | '60'>('ALL');
  const [format, setFormat] = useState<'CSV' | 'PDF'>('CSV');

  const filteredSamples = useMemo(() => {
    const now = Date.now();
    return samples.filter((s) => {
      if (conveyorFilter !== 'ALL' && s.conveyorSize !== conveyorFilter) return false;
      if (conditionFilter !== 'ALL' && s.condition !== conditionFilter) return false;
      if (windowMinutes !== 'ALL') {
        const cutoff = now - Number(windowMinutes) * 60_000;
        if (s.timestamp < cutoff) return false;
      }
      return true;
    });
  }, [samples, conveyorFilter, conditionFilter, windowMinutes]);

  const selectedSensorObj = sensors.find((x) => x.sensorId === sensorIdFilter);

  const exportRows = useMemo(
    () =>
      buildExportRows(
        filteredSamples,
        sensorIdFilter,
        selectedSensorObj ? selectedSensorObj.type : 'ALL'
      ),
    [filteredSamples, sensorIdFilter, selectedSensorObj]
  );

  if (!open) return null;

  const handleDownload = () => {
    const summary = `Range: ${windowMinutes === 'ALL' ? 'Session' : windowMinutes + 'm'} | Conveyor: ${conveyorFilter} | Sensor: ${sensorIdFilter} | Condition: ${conditionFilter}`;
    if (format === 'CSV') {
      exportRowsToCSV(exportRows);
    } else {
      exportRowsToPDF(exportRows, summary);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-2xl bg-[#0f1e35] border border-slate-700/80 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-white tracking-wide">
              Export Monitoring Data
            </h2>
            <p className="text-xs text-orange-300 mt-0.5">
              Source: SIMULATED DEMO DATA · Exports match active session records exactly
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-sm">
              <span className="text-slate-300 font-medium">Date / Time Range</span>
              <select
                value={windowMinutes}
                onChange={(e) => setWindowMinutes(e.target.value as typeof windowMinutes)}
                className="w-full px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-slate-100 focus:outline-none focus:border-sky-400"
              >
                <option value="ALL">Full Active Session</option>
                <option value="1">Last 1 Minute</option>
                <option value="5">Last 5 Minutes</option>
                <option value="15">Last 15 Minutes</option>
                <option value="60">Last 1 Hour</option>
              </select>
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="text-slate-300 font-medium">Conveyor Configuration</span>
              <select
                value={conveyorFilter}
                onChange={(e) => setConveyorFilter(e.target.value as typeof conveyorFilter)}
                className="w-full px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-slate-100 focus:outline-none focus:border-sky-400"
              >
                <option value="ALL">All Conveyors</option>
                <option value="small">Small Conveyor</option>
                <option value="medium">Medium Conveyor</option>
                <option value="large">Large Conveyor</option>
              </select>
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="text-slate-300 font-medium">Sensor Filter</span>
              <select
                value={sensorIdFilter}
                onChange={(e) => setSensorIdFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-slate-100 focus:outline-none focus:border-sky-400"
              >
                <option value="ALL">All Active Channels</option>
                {sensors.map((s) => (
                  <option key={s.id} value={s.sensorId}>
                    {s.sensorId} · {s.type}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="text-slate-300 font-medium">Joint Condition</span>
              <select
                value={conditionFilter}
                onChange={(e) => setConditionFilter(e.target.value as typeof conditionFilter)}
                className="w-full px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-slate-100 focus:outline-none focus:border-sky-400"
              >
                <option value="ALL">All Conditions</option>
                <option value="NORMAL">NORMAL</option>
                <option value="EARLY">EARLY</option>
                <option value="SEVERE">SEVERE</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-sm text-slate-300 font-medium">Export Format</span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFormat('CSV')}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                  format === 'CSV'
                    ? 'bg-sky-500/15 border-sky-400 text-sky-300'
                    : 'bg-[#091323] border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4" />
                CSV Spreadsheet
              </button>
              <button
                type="button"
                onClick={() => setFormat('PDF')}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                  format === 'PDF'
                    ? 'bg-orange-500/15 border-orange-400 text-orange-300'
                    : 'bg-[#091323] border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                <FileText className="w-4 h-4" />
                PDF Report
              </button>
            </div>
          </div>

          <div className="bg-[#091323] border border-slate-800 rounded-lg px-4 py-3 flex items-center justify-between text-sm">
            <span className="text-slate-400">Matching monitoring records</span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {exportRows.length} rows
            </span>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-slate-300 hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={exportRows.length === 0}
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download {format}
          </button>
        </div>
      </div>
    </div>
  );
};
