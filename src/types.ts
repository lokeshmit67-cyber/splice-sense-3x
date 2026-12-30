export type NavRoute =
  | 'home'
  | 'demo'
  | 'system'
  | 'monitoring'
  | 'condition'
  | 'pulse'
  | 'map'
  | 'management'
  | 'team'
  | 'resources'
  | 'admin';

export type ConveyorSize = 'small' | 'medium' | 'large';
export type SensorType = 'vibration' | 'temperature' | 'strain';
export type JointConditionLevel = 'NORMAL' | 'EARLY' | 'SEVERE' | 'CRITICAL';
export type DataSourceMode = 'SIMULATED DEMO DATA' | 'LIVE HARDWARE DATA' | 'HISTORICAL DATA';
export type ReportStatus = 'Pending' | 'Under Review' | 'Maintenance Scheduled' | 'Resolved';
export type BeltMaterialId = 'rubber-fabric' | 'steel-cord' | 'pvc-solid' | 'heat-resistant';
export type MonitoringControlMode = 'automatic' | 'manual';
export type MapScope = 'tamilnadu' | 'india' | 'worldwide';

export interface BeltMaterialSpec {
  id: BeltMaterialId;
  name: string;
  shortLabel: string;
  specNote: string;
  maxTempC: number;
  minPulleyM: number;
  spliceType: string;
  tempMultiplier: number;
  strainMultiplier: number;
}

export interface SiteConfig {
  companiesEstimate: number;
  workersPerConveyorMin: number;
  workersPerConveyorMax: number;
  downtimeDaysScenario: number;
  maintenanceImpactNote: string;
  baselineDowntimeDays: number;
  monitoredDowntimeDays: number;
  baselineMaintenanceFreq: number;
  monitoredMaintenanceFreq: number;
  baselineFailureExposure: number;
  monitoredFailureExposure: number;
  baselineResponseHours: number;
  monitoredResponseHours: number;
  baselineMaintenanceCost: number;
  monitoredMaintenanceCost: number;
  estimatedProductivityGain: number;
  brandLogoUrl: string;
  heroHeading: string;
  tagline: string;
  aboutSummary: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  date: string;
  description: string;
  priority: 'Standard' | 'Important' | 'Urgent';
}

export interface TargetCompany {
  id: string;
  name: string;
  sector: string;
  row: 1 | 2;
  order: number;
  accentColor: string;
  logoUrl: string;
  shortMark: string;
  headquarters?: string;
  conveyorUse?: string;
  searchQuery?: string;
}

export interface ConveyorConfig {
  id: string;
  name: string;
  size: ConveyorSize;
  lengthMeters: number;
  beltWidthMm: number;
  beltSpeedMps: number;
  material: string;
  spliceCount: number;
  location: string;
  description: string;
}

export interface SensorConfig {
  id: string;
  sensorId: string;
  conveyorId: string;
  conveyorSize: ConveyorSize;
  type: SensorType;
  label: string;
  location: string;
  unit: string;
  positionRatio: number; // 0.0 to 1.0 along conveyor length
  side: 'left' | 'right' | 'top';
  status: 'Active' | 'Standby' | 'Maintenance' | 'Offline';
}

export interface ThresholdBand {
  earlyMin: number;
  severeMin: number;
  criticalMin: number;
}

export interface ThresholdsConfig {
  vibration: ThresholdBand; // g RMS
  frequency: ThresholdBand; // Hz
  amplitude: ThresholdBand; // g peak
  temperature: ThresholdBand; // °C
  strainBaselineKn: number; // kN calibrated baseline
  strainEarlyPct: number; // % deviation
  strainSeverePct: number;
  strainCriticalPct: number;
}

export interface TelemetrySample {
  id: string;
  recordNumber: number;
  timestamp: number;
  timeLabel: string;
  dateLabel: string;
  fullDateTimeLabel: string;
  conveyorId: string;
  conveyorSize: ConveyorSize;
  beltMaterial: string;
  pulleyDiameterM: number;
  beltSpeedMps: number;
  vibrationRms: number; // g
  frequency: number; // Hz
  amplitude: number; // g
  temperature: number; // °C
  strainLoad: number; // kN
  strainPctRated: number; // % rated
  strainDeviationPct: number; // %
  condition: JointConditionLevel;
  triggeredParams: string[];
  dataSource: 'SIMULATED DEMO DATA' | 'LIVE HARDWARE DATA' | 'HISTORICAL DATA';
}

export interface MonitoringState {
  activeConveyorSize: ConveyorSize;
  controlMode: MonitoringControlMode;
  beltMaterialId: BeltMaterialId;
  deteriorationLevel: number;
  manualInputs: {
    pulleyDiameterM: number;
    beltSpeedMps: number;
    tempRiseC: number;
    vibrationRms: number;
    frequencyHz: number;
    amplitudeG: number;
    strainPctRated: number;
  };
  resetEpoch: number;
  updatedAt?: string;
}

export interface DelegatedAdminEmail {
  email: string;
  note?: string;
  addedBy?: string;
  createdAt?: string;
}

export interface ClassificationResult {
  level: JointConditionLevel;
  triggeredParams: {
    parameter: string;
    value: string;
    thresholdText: string;
    severity: JointConditionLevel;
  }[];
  reasoning: string;
  recommendedAction: string;
  strainStatus: JointConditionLevel;
}

export interface AlertEvent {
  id: string;
  timestamp: number;
  timeLabel: string;
  dateLabel: string;
  fullDateTimeLabel: string;
  conveyorId: string;
  conveyorSize: ConveyorSize;
  condition: JointConditionLevel;
  previousCondition: JointConditionLevel;
  triggeredParameter: string;
  vibrationRms: number;
  frequency: number;
  amplitude: number;
  temperature: number;
  strainLoad: number;
  recommendedAction: string;
  dataSource: 'SIMULATED DEMO DATA' | 'LIVE HARDWARE DATA';
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  description: string;
  photoUrl: string;
  order: number;
}

export interface IndustryLocation {
  id: string;
  company: string;
  facility: string;
  country: string;
  region: string;
  lat: number;
  lng: number;
  category:
    | 'Mining'
    | 'Steel manufacturing'
    | 'Cement'
    | 'Power plants'
    | 'Ports'
    | 'Material handling';
  conveyorApplication: string;
  source: string;
  verificationStatus:
    | 'Verified conveyor facility'
    | 'Potential conveyor application'
    | 'Admin-added location';
}

export interface ManagementReport {
  id: string;
  conveyorId: string;
  department: string;
  issueTitle: string;
  jointCondition: JointConditionLevel;
  detectedFault: string;
  severity: 'Low' | 'Moderate' | 'High' | 'Critical';
  readingsSummary: string;
  reportDateTime: string;
  description: string;
  recommendedAction: string;
  attachedReportRef: string;
  status: ReportStatus;
  submittedByUid: string;
  submittedByEmail: string;
  dataSource: 'SIMULATED DEMO DATA' | 'LIVE HARDWARE DATA';
  createdAt?: string;
}

export interface AuditLogItem {
  id: string;
  actorUid: string;
  actorEmail: string;
  section: string;
  action: string;
  details: string;
  createdAtLabel: string;
}
