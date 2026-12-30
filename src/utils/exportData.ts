import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ManagementReport, TelemetrySample } from '../types';
import { formatFullDateTime } from '../data/defaults';

export interface ExportRow {
  date: string;
  time: string;
  conveyorId: string;
  conveyorSize: string;
  sensorId: string;
  sensorType: string;
  material: string;
  vibration: string;
  frequency: string;
  amplitude: string;
  temperature: string;
  strain: string;
  condition: string;
  alertDetails: string;
  dataSource: string;
}

export function buildExportRows(
  samples: TelemetrySample[],
  sensorIdFilter: string,
  sensorTypeFilter: string
): ExportRow[] {
  return samples.map((s) => ({
    date: s.dateLabel,
    time: s.timeLabel,
    conveyorId: s.conveyorId,
    conveyorSize: s.conveyorSize.toUpperCase(),
    sensorId: sensorIdFilter === 'ALL' ? `ZONE-${s.conveyorSize[0].toUpperCase()}1` : sensorIdFilter,
    sensorType: sensorTypeFilter === 'ALL' ? 'Multi-Channel' : sensorTypeFilter,
    material: s.beltMaterial,
    vibration: `${s.vibrationRms.toFixed(2)} g`,
    frequency: `${s.frequency.toFixed(1)} Hz`,
    amplitude: `${s.amplitude.toFixed(2)} g`,
    temperature: `${s.temperature.toFixed(1)} °C`,
    strain: `${s.strainLoad.toFixed(1)} kN (${s.strainPctRated}%)`,
    condition: s.condition,
    alertDetails:
      s.triggeredParams.length > 0 ? s.triggeredParams.join('; ') : 'Within provisional normal limits',
    dataSource: s.dataSource,
  }));
}

export function exportRowsToCSV(rows: ExportRow[], filename = 'splicesense-3x-monitoring-export.csv') {
  const headers = [
    'Date',
    'Time',
    'Conveyor ID',
    'Conveyor Size',
    'Sensor ID',
    'Sensor Type',
    'Belt Material',
    'Vibration RMS',
    'Frequency',
    'Amplitude',
    'Temperature',
    'Strain/Load',
    'Joint Condition',
    'Alert Details',
    'Data Source',
  ];

  const escapeCsv = (val: string) => {
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.date,
        r.time,
        r.conveyorId,
        r.conveyorSize,
        r.sensorId,
        r.sensorType,
        r.material,
        r.vibration,
        r.frequency,
        r.amplitude,
        r.temperature,
        r.strain,
        r.condition,
        r.alertDetails,
        r.dataSource,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportRowsToPDF(
  rows: ExportRow[],
  filterSummary: string,
  filename = 'splicesense-3x-monitoring-report.pdf'
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFillColor(6, 13, 24);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 74, 'F');

  doc.setTextColor(56, 189, 248);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('SPLICESENSE-3X  |  MONITORING DATA EXPORT', 32, 34);

  doc.setTextColor(249, 115, 22);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('SIMULATED DEMO DATA — Illustrative monitoring output only', 32, 54);

  doc.setTextColor(51, 65, 85);
  doc.setFontSize(9);
  doc.text(`Generated: ${formatFullDateTime()}   |   Filters: ${filterSummary}`, 32, 92);

  autoTable(doc, {
    startY: 106,
    head: [[
      'Date', 'Time', 'Conveyor', 'Material', 'Vib RMS', 'Freq', 'Amp', 'Temp', 'Strain', 'Condition',
    ]],
    body: rows.slice(0, 200).map((r) => [
      r.date,
      r.time,
      r.conveyorId,
      r.material,
      r.vibration,
      r.frequency,
      r.amplitude,
      r.temperature,
      r.strain,
      r.condition,
    ]),
    styles: {
      fontSize: 7.5,
      cellPadding: 4,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [15, 30, 53],
      textColor: [248, 250, 252],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [241, 245, 249],
    },
  });

  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Provisional demonstration export. Thresholds and readings shown are illustrative until connected to calibrated field sensors.',
    32,
    pageHeight - 20
  );

  doc.save(filename);
}

export function exportManagementReportPDF(report: ManagementReport) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  doc.setFillColor(6, 13, 24);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 82, 'F');

  doc.setTextColor(56, 189, 248);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('SPLICESENSE-3X MAINTENANCE REPORT', 36, 36);

  doc.setTextColor(249, 115, 22);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`${report.dataSource}   |   Status: ${report.status}`, 36, 58);

  doc.setTextColor(15, 23, 42);
  const rows: [string, string][] = [
    ['Report ID', report.id],
    ['Conveyor No', report.conveyorId],
    ['Department', report.department],
    ['Issue Title', report.issueTitle],
    ['Date & Time', report.reportDateTime],
    ['Status', report.status],
  ];

  autoTable(doc, {
    startY: 114,
    head: [['Field', 'Details']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [15, 30, 53], textColor: [248, 250, 252] },
    columnStyles: { 0: { cellWidth: 160, fontStyle: 'bold' } },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 320;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Description', 36, finalY + 30);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const descLines = doc.splitTextToSize(report.description, 520);
  doc.text(descLines, 36, finalY + 48);

  doc.save(`splicesense-report-${report.id}.pdf`);
}

export interface ConditionArchiveExportRow {
  dateIso: string;
  dateLabel: string;
  conveyorName: string;
  jointId: string;
  wearIndexPct: number;
  vibrationRms: number;
  frequency: number;
  amplitude: number;
  temperature: number;
  strainLoad: number;
  strainPctRated: number;
  condition: string;
}

export interface ConditionArchiveExportSummary {
  records: ConditionArchiveExportRow[];
  totalDays: number;
  normalDays: number;
  earlyDays: number;
  severeDays: number;
  criticalDays: number;
  peakVibrationG: number;
  peakTempC: number;
  peakLoadPct: number;
  endCondition: string;
}

export function exportConditionArchiveCSV(
  summary: ConditionArchiveExportSummary,
  conveyorName: string,
  tier: string,
  lengthMeters: number,
  fromIso: string,
  toIso: string
) {
  const escapeCsv = (val: string | number) => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = [
    'Date ISO',
    'Date',
    'Tier',
    'Conveyor Line',
    'Length (m)',
    'Joint ID',
    'Stage',
    'Wear (%)',
    'Vibration RMS (g)',
    'Frequency (Hz)',
    'Amplitude (g)',
    'Temperature (C)',
    'Strain Load (kN)',
    'Load (%)',
  ];

  const lines = [
    headers.join(','),
    ...summary.records.map((r) =>
      [
        r.dateIso,
        r.dateLabel,
        tier.toUpperCase(),
        conveyorName,
        lengthMeters,
        r.jointId,
        r.condition,
        r.wearIndexPct,
        r.vibrationRms.toFixed(2),
        r.frequency.toFixed(1),
        r.amplitude.toFixed(2),
        r.temperature.toFixed(1),
        r.strainLoad.toFixed(1),
        r.strainPctRated,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  const safeConv = conveyorName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `splicesense-archive-${safeConv}-${fromIso}-to-${toIso}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportConditionArchivePDF(
  summary: ConditionArchiveExportSummary,
  conveyorName: string,
  tier: string,
  lengthMeters: number,
  fromIso: string,
  toIso: string
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFillColor(6, 13, 24);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 78, 'F');

  doc.setTextColor(56, 189, 248);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('SPLICESENSE-3X  |  JOINT CONDITION ARCHIVE REPORT', 32, 34);

  doc.setTextColor(249, 115, 22);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Tier: ${tier.toUpperCase()}  |  Conveyor: ${conveyorName} (${lengthMeters} m)  |  Range: ${fromIso} to ${toIso}`,
    32,
    56
  );

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  doc.text(
    `Generated: ${formatFullDateTime()}   |   Total Days: ${summary.totalDays}   |   Normal: ${summary.normalDays}   Early: ${summary.earlyDays}   Severe: ${summary.severeDays}   Critical: ${summary.criticalDays}   |   Peak Vib: ${summary.peakVibrationG.toFixed(2)} g   Peak Temp: ${summary.peakTempC.toFixed(1)} °C   Peak Load: ${summary.peakLoadPct}%`,
    32,
    96
  );

  autoTable(doc, {
    startY: 112,
    head: [[
      'Date',
      'Conveyor',
      'Joint ID',
      'Stage',
      'Wear %',
      'Vib RMS (g)',
      'Freq (Hz)',
      'Amp (g)',
      'Temp (°C)',
      'Load %',
    ]],
    body: summary.records.map((r) => [
      r.dateLabel,
      conveyorName,
      r.jointId,
      r.condition,
      `${r.wearIndexPct}%`,
      r.vibrationRms.toFixed(2),
      r.frequency.toFixed(1),
      r.amplitude.toFixed(2),
      r.temperature.toFixed(1),
      `${r.strainPctRated}%`,
    ]),
    styles: {
      fontSize: 7.5,
      cellPadding: 3.5,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [15, 30, 53],
      textColor: [248, 250, 252],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [241, 245, 249],
    },
  });

  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Illustrative deterministic condition archive generated for trend analysis (not measured field sensor history).',
    32,
    pageHeight - 18
  );

  const safeConv = conveyorName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`splicesense-archive-${safeConv}-${fromIso}-to-${toIso}.pdf`);
}

