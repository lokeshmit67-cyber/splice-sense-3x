import { BELT_MATERIALS, formatFullDate, formatFullDateTime } from '../data/defaults';
import {
  BeltMaterialId,
  ConveyorConfig,
  JointConditionLevel,
  TelemetrySample,
  ThresholdsConfig,
} from '../types';
import { classifyJointCondition, evaluateStrainDeviation } from './classification';

export const CONDITION_RANK: Record<JointConditionLevel, number> = {
  NORMAL: 0,
  EARLY: 1,
  SEVERE: 2,
  CRITICAL: 3,
};

export const CONDITION_SEQUENCE: JointConditionLevel[] = [
  'NORMAL',
  'EARLY',
  'SEVERE',
  'CRITICAL',
];

export const GOOGLE_CALENDAR_URL = 'https://calendar.google.com/calendar/u/0/r?pli=1';

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function getTodayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseIsoDateLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0);
}

/**
 * Generates deterministic, illustrative past telemetry logs for any calendar date
 * prior to today so selecting the same date always displays consistent archived records.
 */
export function generatePastRecordsForDate(
  dateIso: string,
  conveyor: ConveyorConfig,
  thresholds: ThresholdsConfig,
  beltMaterialId: BeltMaterialId,
  recordCount = 12
): TelemetrySample[] {
  const rng = seededRandom(hashString(`${dateIso}:${conveyor.id}:${conveyor.size}`));
  const baseDate = parseIsoDateLocal(dateIso);
  const mat = BELT_MATERIALS.find((m) => m.id === beltMaterialId) || BELT_MATERIALS[0];
  const baseline = thresholds.strainBaselineKn || 120;
  const pulleyDiameterM =
    conveyor.size === 'large' ? 0.8 : conveyor.size === 'medium' ? 0.5 : 0.3;

  // Deterministic progression factor from the date's position within the month
  const dayNum = baseDate.getDate();
  const baseDet = 12 + ((dayNum * 7 + (hashString(conveyor.id) % 19)) % 68);

  const records: TelemetrySample[] = [];
  for (let i = 0; i < recordCount; i++) {
    const hour = 6 + Math.floor((i * 15) / recordCount);
    const minute = Math.floor(rng() * 58);
    const second = Math.floor(rng() * 58);
    const sampleDate = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate(),
      hour,
      minute,
      second
    );

    // Gentle gradual rise across the shift (monotonic trend)
    const det = Math.min(96, Math.max(8, baseDet + (i / recordCount) * 14 + (rng() - 0.5) * 2));
    const ratio = det / 100;
    const curve = Math.pow(ratio, 1.18);

    const vibrationRms = +(
      Math.max(0.1, 0.14 + curve * (thresholds.vibration.criticalMin * 1.12))
    ).toFixed(2);
    const frequency = +(
      Math.max(12, 18 + curve * (thresholds.frequency.criticalMin * 1.02))
    ).toFixed(1);
    const amplitude = +(
      Math.max(0.18, 0.24 + curve * (thresholds.amplitude.criticalMin * 1.1))
    ).toFixed(2);
    const rawTemp = 28 + curve * (thresholds.temperature.criticalMin * 0.85);
    const temperature = +(rawTemp * mat.tempMultiplier).toFixed(1);
    const strainPctRated = Math.round(Math.min(100, Math.max(18, 25 + curve * 70)));
    const strainLoad = Math.max(
      baseline * 0.86,
      +(baseline * (0.94 + (strainPctRated / 100) * 0.56 * mat.strainMultiplier)).toFixed(1)
    );
    const strainEval = evaluateStrainDeviation(strainLoad, thresholds);
    const cls = classifyJointCondition(
      { vibrationRms, frequency, amplitude, temperature, strainLoad },
      thresholds
    );

    records.push({
      id: `hist-${dateIso}-${conveyor.id}-${i + 1}`,
      recordNumber: i + 1,
      timestamp: sampleDate.getTime(),
      timeLabel: sampleDate.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      dateLabel: formatFullDate(sampleDate),
      fullDateTimeLabel: formatFullDateTime(sampleDate),
      conveyorId: conveyor.id,
      conveyorSize: conveyor.size,
      beltMaterial: mat.name,
      pulleyDiameterM,
      beltSpeedMps: conveyor.beltSpeedMps,
      vibrationRms,
      frequency,
      amplitude,
      temperature,
      strainLoad,
      strainPctRated,
      strainDeviationPct: +strainEval.pct.toFixed(1),
      condition: cls.level,
      triggeredParams: cls.triggeredParams.map((p) => `${p.parameter}: ${p.value}`),
      dataSource: 'HISTORICAL DATA',
    });
  }

  return records.reverse();
}

/**
 * Computes a deterministic per-conveyor condition snapshot from the active deterioration
 * baseline so multiple conveyors in the same tier (e.g., CV-M01..CV-M07) show distinct
 * joint conditions and realistic variation.
 */
export function computeConveyorConditionSnapshot(
  conveyor: ConveyorConfig,
  index: number,
  baseDeterioration: number,
  thresholds: ThresholdsConfig,
  beltMaterialId: BeltMaterialId
): {
  jointId: string;
  deteriorationPct: number;
  vibrationRms: number;
  frequency: number;
  amplitude: number;
  temperature: number;
  strainLoad: number;
  strainPctRated: number;
  condition: JointConditionLevel;
} {
  const mat = BELT_MATERIALS.find((m) => m.id === beltMaterialId) || BELT_MATERIALS[0];
  const baseline = thresholds.strainBaselineKn || 120;
  // Spread conveyors gently across realistic operating offsets around base deterioration
  const offsetTable = [0, -14, 16, -24, 9, -8, 22, -18, 12];
  const offset = index === 0 ? 0 : offsetTable[index % offsetTable.length];
  const det = Math.max(8, Math.min(98, baseDeterioration + offset));
  const curve = Math.pow(det / 100, 1.18);

  const vibrationRms = +(0.14 + curve * (thresholds.vibration.criticalMin * 1.14)).toFixed(2);
  const frequency = +(18 + curve * (thresholds.frequency.criticalMin * 1.03)).toFixed(1);
  const amplitude = +(0.24 + curve * (thresholds.amplitude.criticalMin * 1.1)).toFixed(2);
  const temperature = +((29 + curve * (thresholds.temperature.criticalMin * 0.86)) * mat.tempMultiplier).toFixed(1);
  const strainPctRated = Math.round(Math.min(100, Math.max(18, 26 + curve * 70)));
  const strainLoad = +(baseline * (0.94 + (strainPctRated / 100) * 0.56 * mat.strainMultiplier)).toFixed(1);

  const cls = classifyJointCondition(
    { vibrationRms, frequency, amplitude, temperature, strainLoad },
    thresholds
  );

  const tierChar = conveyor.size === 'large' ? 'L' : conveyor.size === 'medium' ? 'M' : 'S';
  const jointNum = String(index + 1).padStart(2, '0');

  return {
    jointId: `JNT-${tierChar}${jointNum}`,
    deteriorationPct: Math.round(det),
    vibrationRms,
    frequency,
    amplitude,
    temperature,
    strainLoad,
    strainPctRated,
    condition: cls.level,
  };
}

export interface RangeHistoryRecord {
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
  condition: JointConditionLevel;
}

export interface DateRangeAnalysisSummary {
  records: RangeHistoryRecord[];
  totalDays: number;
  normalDays: number;
  earlyDays: number;
  severeDays: number;
  criticalDays: number;
  peakVibrationG: number;
  peakTempC: number;
  peakLoadPct: number;
  endCondition: JointConditionLevel;
}

/**
 * Generates deterministic illustrative daily joint condition records across any
 * selected calendar date range (e.g. 2026-10-10 to 2026-12-31) with a realistic
 * gradual upward progression trend from Normal to Critical.
 */
export function generateDateRangeAnalysis(
  fromIso: string,
  toIso: string,
  conveyor: ConveyorConfig,
  thresholds: ThresholdsConfig,
  beltMaterialId: BeltMaterialId
): DateRangeAnalysisSummary {
  const start = parseIsoDateLocal(fromIso);
  const end = parseIsoDateLocal(toIso);
  const safeStart = start.getTime() <= end.getTime() ? start : end;
  const safeEnd = start.getTime() <= end.getTime() ? end : start;

  const dayMs = 24 * 60 * 60 * 1000;
  const rawDays = Math.floor((safeEnd.getTime() - safeStart.getTime()) / dayMs) + 1;
  const totalDays = Math.max(1, Math.min(366, rawDays));

  const rng = seededRandom(hashString(`${fromIso}:${toIso}:${conveyor.id}`));
  const mat = BELT_MATERIALS.find((m) => m.id === beltMaterialId) || BELT_MATERIALS[0];
  const baseline = thresholds.strainBaselineKn || 120;
  const tierChar = conveyor.size === 'large' ? 'L' : conveyor.size === 'medium' ? 'M' : 'S';
  const jointSuffix = conveyor.name.match(/\d+/)?.[0]?.padStart(2, '0') || '01';
  const jointId = `JNT-${tierChar}${jointSuffix}`;

  const records: RangeHistoryRecord[] = [];
  let normalDays = 0;
  let earlyDays = 0;
  let severeDays = 0;
  let criticalDays = 0;
  let peakVibrationG = 0;
  let peakTempC = 0;
  let peakLoadPct = 0;

  for (let i = 0; i < totalDays; i++) {
    const d = new Date(safeStart.getTime() + i * dayMs);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateIso = `${y}-${m}-${day}`;

    // Monotonic progressive wear curve across the requested window
    const progress = totalDays === 1 ? 0.5 : i / (totalDays - 1);
    const det = Math.min(96, Math.max(10, 12 + Math.pow(progress, 1.15) * 80 + (rng() - 0.5) * 2.2));
    const curve = Math.pow(det / 100, 1.18);

    const vibrationRms = +(
      Math.max(0.1, 0.14 + curve * (thresholds.vibration.criticalMin * 1.14))
    ).toFixed(2);
    const frequency = +(
      Math.max(14, 18 + curve * (thresholds.frequency.criticalMin * 1.03))
    ).toFixed(1);
    const amplitude = +(
      Math.max(0.2, 0.24 + curve * (thresholds.amplitude.criticalMin * 1.1))
    ).toFixed(2);
    const temperature = +(
      (29 + curve * (thresholds.temperature.criticalMin * 0.86)) *
      mat.tempMultiplier
    ).toFixed(1);
    const strainPctRated = Math.round(Math.min(100, Math.max(20, 26 + curve * 70)));
    const strainLoad = +(
      baseline * (0.94 + (strainPctRated / 100) * 0.56 * mat.strainMultiplier)
    ).toFixed(1);

    const cls = classifyJointCondition(
      { vibrationRms, frequency, amplitude, temperature, strainLoad },
      thresholds
    );

    if (cls.level === 'NORMAL') normalDays++;
    else if (cls.level === 'EARLY') earlyDays++;
    else if (cls.level === 'SEVERE') severeDays++;
    else criticalDays++;

    if (vibrationRms > peakVibrationG) peakVibrationG = vibrationRms;
    if (temperature > peakTempC) peakTempC = temperature;
    if (strainPctRated > peakLoadPct) peakLoadPct = strainPctRated;

    records.push({
      dateIso,
      dateLabel: formatFullDate(d),
      conveyorName: conveyor.name,
      jointId,
      wearIndexPct: Math.round(det),
      vibrationRms,
      frequency,
      amplitude,
      temperature,
      strainLoad,
      strainPctRated,
      condition: cls.level,
    });
  }

  return {
    records,
    totalDays,
    normalDays,
    earlyDays,
    severeDays,
    criticalDays,
    peakVibrationG,
    peakTempC,
    peakLoadPct,
    endCondition: records[records.length - 1]?.condition || 'NORMAL',
  };
}

