import {
  ClassificationResult,
  JointConditionLevel,
  ThresholdBand,
  ThresholdsConfig,
} from '../types';

const SEVERITY_RANK: Record<JointConditionLevel, number> = {
  NORMAL: 0,
  EARLY: 1,
  SEVERE: 2,
  CRITICAL: 3,
};

export function evaluateBand(value: number, band: ThresholdBand): JointConditionLevel {
  if (value >= band.criticalMin) return 'CRITICAL';
  if (value >= band.severeMin) return 'SEVERE';
  if (value >= band.earlyMin) return 'EARLY';
  return 'NORMAL';
}

export function evaluateStrainDeviation(
  strainLoadKn: number,
  thresholds: ThresholdsConfig
): { pct: number; level: JointConditionLevel } {
  const baseline = thresholds.strainBaselineKn > 0 ? thresholds.strainBaselineKn : 1;
  const pct = Math.abs(((strainLoadKn - baseline) / baseline) * 100);
  if (pct >= thresholds.strainCriticalPct) return { pct, level: 'CRITICAL' };
  if (pct >= thresholds.strainSeverePct) return { pct, level: 'SEVERE' };
  if (pct >= thresholds.strainEarlyPct) return { pct, level: 'EARLY' };
  return { pct, level: 'NORMAL' };
}

export function classifyJointCondition(
  readings: {
    vibrationRms: number;
    frequency: number;
    amplitude: number;
    temperature: number;
    strainLoad: number;
  },
  thresholds: ThresholdsConfig
): ClassificationResult {
  const vibLevel = evaluateBand(readings.vibrationRms, thresholds.vibration);
  const freqLevel = evaluateBand(readings.frequency, thresholds.frequency);
  const ampLevel = evaluateBand(readings.amplitude, thresholds.amplitude);
  const tempLevel = evaluateBand(readings.temperature, thresholds.temperature);
  const strainEval = evaluateStrainDeviation(readings.strainLoad, thresholds);

  const checks: {
    parameter: string;
    value: string;
    thresholdText: string;
    severity: JointConditionLevel;
  }[] = [
    {
      parameter: 'Vibration RMS',
      value: `${readings.vibrationRms.toFixed(2)} g`,
      thresholdText:
        vibLevel === 'CRITICAL'
          ? `>= ${thresholds.vibration.criticalMin.toFixed(2)} g`
          : vibLevel === 'SEVERE'
            ? `${thresholds.vibration.severeMin.toFixed(2)}–${thresholds.vibration.criticalMin.toFixed(2)} g`
            : vibLevel === 'EARLY'
              ? `${thresholds.vibration.earlyMin.toFixed(2)}–${thresholds.vibration.severeMin.toFixed(2)} g`
              : `< ${thresholds.vibration.earlyMin.toFixed(2)} g`,
      severity: vibLevel,
    },
    {
      parameter: 'Frequency',
      value: `${readings.frequency.toFixed(1)} Hz`,
      thresholdText:
        freqLevel === 'CRITICAL'
          ? `>= ${thresholds.frequency.criticalMin} Hz`
          : freqLevel === 'SEVERE'
            ? `${thresholds.frequency.severeMin}–${thresholds.frequency.criticalMin} Hz`
            : freqLevel === 'EARLY'
              ? `${thresholds.frequency.earlyMin}–${thresholds.frequency.severeMin} Hz`
              : `< ${thresholds.frequency.earlyMin} Hz`,
      severity: freqLevel,
    },
    {
      parameter: 'Amplitude',
      value: `${readings.amplitude.toFixed(2)} g`,
      thresholdText:
        ampLevel === 'CRITICAL'
          ? `>= ${thresholds.amplitude.criticalMin.toFixed(2)} g`
          : ampLevel === 'SEVERE'
            ? `${thresholds.amplitude.severeMin.toFixed(2)}–${thresholds.amplitude.criticalMin.toFixed(2)} g`
            : ampLevel === 'EARLY'
              ? `${thresholds.amplitude.earlyMin.toFixed(2)}–${thresholds.amplitude.severeMin.toFixed(2)} g`
              : `< ${thresholds.amplitude.earlyMin.toFixed(2)} g`,
      severity: ampLevel,
    },
    {
      parameter: 'Temperature',
      value: `${readings.temperature.toFixed(1)} °C`,
      thresholdText:
        tempLevel === 'CRITICAL'
          ? `>= ${thresholds.temperature.criticalMin} °C`
          : tempLevel === 'SEVERE'
            ? `${thresholds.temperature.severeMin}–${thresholds.temperature.criticalMin} °C`
            : tempLevel === 'EARLY'
              ? `${thresholds.temperature.earlyMin}–${thresholds.temperature.severeMin} °C`
              : `< ${thresholds.temperature.earlyMin} °C`,
      severity: tempLevel,
    },
    {
      parameter: 'Strain / Load Deviation',
      value: `${readings.strainLoad.toFixed(1)} kN (${strainEval.pct.toFixed(1)}%)`,
      thresholdText:
        strainEval.level === 'CRITICAL'
          ? `>= ${thresholds.strainCriticalPct}% from ${thresholds.strainBaselineKn} kN`
          : strainEval.level === 'SEVERE'
            ? `${thresholds.strainSeverePct}–${thresholds.strainCriticalPct}% deviation`
            : strainEval.level === 'EARLY'
              ? `${thresholds.strainEarlyPct}–${thresholds.strainSeverePct}% deviation`
              : `< ${thresholds.strainEarlyPct}% deviation`,
      severity: strainEval.level,
    },
  ];

  let highest: JointConditionLevel = 'NORMAL';
  for (const c of checks) {
    if (SEVERITY_RANK[c.severity] > SEVERITY_RANK[highest]) {
      highest = c.severity;
    }
  }

  const triggered = checks.filter((c) => c.severity === highest && highest !== 'NORMAL');
  const allAbnormal = checks.filter((c) => c.severity !== 'NORMAL');

  const recommendedActions: Record<JointConditionLevel, string> = {
    NORMAL:
      'Continue automated monitoring. Maintain routine scheduled visual inspection cadence during planned shutdowns.',
    EARLY:
      'Log trend observation and compare against recent passes. Schedule a close visual and thermal check of the splice during the next planned maintenance window.',
    SEVERE:
      'Notify maintenance supervisor and inspect splice edges, idlers, and tensioning frame promptly. Prepare vulcanizing/repair contingency materials.',
    CRITICAL:
      'Execute site-approved controlled shutdown and LOTO inspection protocol immediately. Do not resume full-load operation until joint integrity is verified by qualified NDT/mechanical engineers.',
  };

  const reasoning =
    highest === 'NORMAL'
      ? 'All evaluated parameters (vibration RMS, frequency, amplitude, temperature, and calibrated strain/load deviation) remain within provisional normal bands.'
      : `Highest triggered classification is ${highest}, driven by ${triggered
          .map((t) => `${t.parameter} (${t.value})`)
          .join(', ')}. ${
          allAbnormal.length > triggered.length
            ? `${allAbnormal.length} total channels show non-normal readings.`
            : ''
        } Cross-check multi-parameter trends and physical inspection before making maintenance decisions.`;

  return {
    level: highest,
    triggeredParams: triggered,
    reasoning,
    recommendedAction: recommendedActions[highest],
    strainStatus: strainEval.level,
  };
}

export function calculateDowntimeReductionPct(baseline: number, monitored: number): number {
  if (!baseline || baseline <= 0) return 0;
  return ((baseline - monitored) / baseline) * 100;
}
