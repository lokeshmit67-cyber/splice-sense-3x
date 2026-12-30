import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  testConnection,
} from '../firebase';
import {
  AlertEvent,
  AnnouncementItem,
  BeltMaterialId,
  ClassificationResult,
  ConveyorConfig,
  ConveyorSize,
  DataSourceMode,
  IndustryLocation,
  JointConditionLevel,
  ManagementReport,
  MonitoringControlMode,
  MonitoringState,
  SensorConfig,
  SiteConfig,
  TargetCompany,
  TeamMember,
  TelemetrySample,
  ThresholdsConfig,
} from '../types';
import {
  BELT_MATERIALS,
  DEFAULT_ANNOUNCEMENTS,
  DEFAULT_CONVEYORS,
  DEFAULT_INDUSTRY_LOCATIONS,
  DEFAULT_SENSORS,
  DEFAULT_SITE_CONFIG,
  DEFAULT_SIZE_THRESHOLDS,
  DEFAULT_TARGET_COMPANIES,
  DEFAULT_TEAM_MEMBERS,
  DEFAULT_THRESHOLDS,
  formatFullDate,
  formatFullDateTime,
} from '../data/defaults';
import { getFullIndustryCatalog } from '../data/industryCatalog';
import {
  classifyJointCondition,
  evaluateStrainDeviation,
} from '../utils/classification';
import { CONDITION_RANK } from '../utils/history';

export interface ManualInputsState {
  pulleyDiameterM: number;
  beltSpeedMps: number;
  tempRiseC: number;
  vibrationRms: number;
  frequencyHz: number;
  amplitudeG: number;
  strainPctRated: number;
}

const DEFAULT_MANUAL_INPUTS: ManualInputsState = {
  pulleyDiameterM: 0.30,
  beltSpeedMps: 2.2,
  tempRiseC: 8,
  vibrationRms: 0.18,
  frequencyHz: 22,
  amplitudeG: 0.32,
  strainPctRated: 34,
};

const STORAGE_RECORD_KEY = 'ss3x_record_counter_v2';
const STORAGE_EPOCH_KEY = 'ss3x_record_epoch_v2';

function readStoredCounter(): { count: number; epoch: number } {
  try {
    const rawCount = Number(window.localStorage.getItem(STORAGE_RECORD_KEY) || '0');
    const rawEpoch = Number(window.localStorage.getItem(STORAGE_EPOCH_KEY) || '1');
    return {
      count: Number.isFinite(rawCount) && rawCount > 0 ? Math.floor(rawCount) : 24,
      epoch: Number.isFinite(rawEpoch) && rawEpoch > 0 ? rawEpoch : 1,
    };
  } catch {
    return { count: 24, epoch: 1 };
  }
}

function writeStoredCounter(count: number, epoch: number) {
  try {
    window.localStorage.setItem(STORAGE_RECORD_KEY, String(count));
    window.localStorage.setItem(STORAGE_EPOCH_KEY, String(epoch));
  } catch {
    // Ignore storage quota issues in restricted browsers
  }
}

interface AppDataContextValue {
  // Auth & RBAC
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  isPrimaryAdmin: boolean;
  firebaseOnline: boolean;
  dataSyncedFromCloud: boolean;

  // Editable platform records
  siteConfig: SiteConfig;
  announcements: AnnouncementItem[];
  targetCompanies: TargetCompany[];
  conveyors: ConveyorConfig[];
  sensors: SensorConfig[];
  thresholds: ThresholdsConfig;
  sizeThresholds: Record<ConveyorSize, ThresholdsConfig>;
  teamMembers: TeamMember[];
  industryLocations: IndustryLocation[];
  localReports: ManagementReport[];
  addLocalReport: (r: ManagementReport) => void;
  updateLocalReportStatus: (id: string, status: ManagementReport['status']) => void;
  refreshPublicData: () => Promise<void>;
  seedInitialDataToFirestore: () => Promise<void>;

  // Live Monitoring Simulation Engine
  isMonitoring: boolean;
  startMonitoring: () => void;
  pauseMonitoring: () => void;
  resumeMonitoring: () => void;
  resetDemo: () => void;
  restartAutoCycle: () => void;
  activeConveyorSize: ConveyorSize;
  setActiveConveyorSize: (size: ConveyorSize) => void;
  controlMode: MonitoringControlMode;
  setControlMode: (mode: MonitoringControlMode) => void;
  beltMaterialId: BeltMaterialId;
  setBeltMaterialId: (id: BeltMaterialId) => void;
  manualInputs: ManualInputsState;
  setManualInputs: React.Dispatch<React.SetStateAction<ManualInputsState>>;
  saveManualInputsToCloud: (next: ManualInputsState) => Promise<void>;
  applyPreset: (stage: JointConditionLevel) => void;
  deteriorationLevel: number;
  setDeteriorationLevel: (val: number) => void;
  dataSourceMode: DataSourceMode;
  setDataSourceMode: (mode: DataSourceMode) => void;
  samples: TelemetrySample[];
  latestSample: TelemetrySample;
  latestClassification: ClassificationResult;
  totalRecordCount: number;
  alerts: AlertEvent[];
  clearAlerts: () => void;
  monitoringDurationSec: number;
  hardwareConnected: boolean;
  resetEpoch: number;

  // Progressive Joint Life Condition controls
  simDay: number;
  setSimDay: (day: number) => void;
  simRunning: boolean;
  startSim100: () => void;
  pauseSim100: () => void;
  nextSimDay: () => void;
  resetSim100: () => void;
  getConditionForDay: (day: number) => JointConditionLevel;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function getGradualConditionForDay(day: number): JointConditionLevel {
  if (day <= 30) return 'NORMAL';
  if (day <= 58) return 'EARLY';
  if (day <= 82) return 'SEVERE';
  return 'CRITICAL';
}

function makeSampleFromInputs(
  conveyorId: string,
  conveyorSize: ConveyorSize,
  thresholds: ThresholdsConfig,
  beltMaterialId: BeltMaterialId,
  inputs: {
    pulleyDiameterM: number;
    beltSpeedMps: number;
    vibrationRms: number;
    frequency: number;
    amplitude: number;
    temperature: number;
    strainPctRated: number;
  },
  recordNumber: number,
  tickOffsetMs = 0
): TelemetrySample {
  const now = Date.now() - tickOffsetMs;
  const d = new Date(now);
  const mat = BELT_MATERIALS.find((m) => m.id === beltMaterialId) || BELT_MATERIALS[0];
  const baseline = thresholds.strainBaselineKn || 120;
  const strainLoad = Math.max(
    baseline * 0.85,
    +(baseline * (0.94 + (inputs.strainPctRated / 100) * 0.56 * mat.strainMultiplier)).toFixed(1)
  );
  const temperature = +(inputs.temperature * mat.tempMultiplier).toFixed(1);
  const strainEval = evaluateStrainDeviation(strainLoad, thresholds);
  const classification = classifyJointCondition(
    {
      vibrationRms: inputs.vibrationRms,
      frequency: inputs.frequency,
      amplitude: inputs.amplitude,
      temperature,
      strainLoad,
    },
    thresholds
  );

  return {
    id: `smp-${now}-${recordNumber}`,
    recordNumber,
    timestamp: now,
    timeLabel: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    dateLabel: formatFullDate(d),
    fullDateTimeLabel: formatFullDateTime(d),
    conveyorId,
    conveyorSize,
    beltMaterial: mat.name,
    pulleyDiameterM: inputs.pulleyDiameterM,
    beltSpeedMps: inputs.beltSpeedMps,
    vibrationRms: +inputs.vibrationRms.toFixed(2),
    frequency: +inputs.frequency.toFixed(1),
    amplitude: +inputs.amplitude.toFixed(2),
    temperature,
    strainLoad,
    strainPctRated: Math.round(inputs.strainPctRated),
    strainDeviationPct: +strainEval.pct.toFixed(1),
    condition: classification.level,
    triggeredParams: classification.triggeredParams.map((p) => `${p.parameter}: ${p.value}`),
    dataSource: 'SIMULATED DEMO DATA',
  };
}

function inputsForDeterioration(
  detPct: number,
  thresholds: ThresholdsConfig,
  conveyorSize: ConveyorSize,
  jitter = true
) {
  const ratio = Math.max(0, Math.min(1, detPct / 100));
  const noise = jitter ? (Math.random() - 0.5) * 0.015 : 0;
  const vibCrit = thresholds.vibration.criticalMin;
  const freqCrit = thresholds.frequency.criticalMin;
  const ampCrit = thresholds.amplitude.criticalMin;
  const tempCrit = thresholds.temperature.criticalMin;

  const curve = Math.pow(ratio, 1.18);
  const vibrationRms = Math.max(0.10, 0.14 + curve * (vibCrit * 1.16) + noise);
  const frequency = Math.max(12, 18 + curve * (freqCrit * 1.04) + noise * 25);
  const amplitude = Math.max(0.18, 0.24 + curve * (ampCrit * 1.12) + noise * 1.4);
  const temperature = Math.max(26, 29 + curve * (tempCrit * 0.88) + noise * 10);
  const strainPctRated = Math.max(18, Math.min(100, 26 + curve * 72 + noise * 15));
  const pulleyDiameterM = conveyorSize === 'large' ? 0.80 : conveyorSize === 'medium' ? 0.50 : 0.30;
  const beltSpeedMps = conveyorSize === 'large' ? 5.2 : conveyorSize === 'medium' ? 3.6 : 2.2;

  return {
    pulleyDiameterM,
    beltSpeedMps,
    vibrationRms,
    frequency,
    amplitude,
    temperature,
    strainPctRated,
  };
}

function buildInitialSamples(
  conveyorId: string,
  size: ConveyorSize,
  thresholds: ThresholdsConfig,
  beltMaterialId: BeltMaterialId,
  endRecordNum: number
): TelemetrySample[] {
  const arr: TelemetrySample[] = [];
  const count = 24;
  const startNum = Math.max(1, endRecordNum - count + 1);
  for (let i = 0; i < count; i++) {
    const det = 10 + i * 0.38;
    arr.push(
      makeSampleFromInputs(
        conveyorId,
        size,
        thresholds,
        beltMaterialId,
        inputsForDeterioration(det, thresholds, size, true),
        startNum + i,
        (count - i) * 1500
      )
    );
  }
  return arr;
}

export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const stored = useMemo(() => readStoredCounter(), []);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [firebaseOnline, setFirebaseOnline] = useState(true);
  const [dataSyncedFromCloud, setDataSyncedFromCloud] = useState(false);

  const isPrimaryAdmin =
    Boolean(user?.emailVerified) &&
    (user?.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>(DEFAULT_ANNOUNCEMENTS);
  const [targetCompanies, setTargetCompanies] = useState<TargetCompany[]>(DEFAULT_TARGET_COMPANIES);
  const [conveyors, setConveyors] = useState<ConveyorConfig[]>(DEFAULT_CONVEYORS);
  const [sensors, setSensors] = useState<SensorConfig[]>(DEFAULT_SENSORS);
  const [sizeThresholds, setSizeThresholds] = useState<Record<ConveyorSize, ThresholdsConfig>>(
    DEFAULT_SIZE_THRESHOLDS
  );
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(DEFAULT_TEAM_MEMBERS);
  const [industryLocations, setIndustryLocations] =
    useState<IndustryLocation[]>(() => getFullIndustryCatalog());
  const [localReports, setLocalReports] = useState<ManagementReport[]>([]);

  // Shared monitoring control state (synced live from Firestore monitoringState/main)
  const [activeConveyorSize, setActiveConveyorSizeState] = useState<ConveyorSize>('medium');
  const [controlMode, setControlModeState] = useState<MonitoringControlMode>('automatic');
  const [beltMaterialId, setBeltMaterialIdState] = useState<BeltMaterialId>('rubber-fabric');
  const [manualInputs, setManualInputs] = useState<ManualInputsState>(DEFAULT_MANUAL_INPUTS);
  const [isMonitoring, setIsMonitoring] = useState(true);
  const [deteriorationLevel, setDeteriorationLevelState] = useState(16);
  const [dataSourceMode, setDataSourceMode] = useState<DataSourceMode>('SIMULATED DEMO DATA');
  const [monitoringDurationSec, setMonitoringDurationSec] = useState(30);
  const [resetEpoch, setResetEpoch] = useState<number>(stored.epoch);
  const [totalRecordCount, setTotalRecordCount] = useState<number>(stored.count);

  // Progressive Joint Life Condition state
  const [simDay, setSimDay] = useState(1);
  const [simRunning, setSimRunning] = useState(false);

  const thresholds = sizeThresholds[activeConveyorSize] || DEFAULT_THRESHOLDS;

  const [samples, setSamples] = useState<TelemetrySample[]>(() =>
    buildInitialSamples(
      'conv-medium-01',
      'medium',
      DEFAULT_SIZE_THRESHOLDS.medium,
      'rubber-fabric',
      stored.count
    )
  );

  // Strictly gradual alert transition history (starts at NORMAL baseline)
  const [alerts, setAlerts] = useState<AlertEvent[]>(() => {
    const initD = new Date(Date.now() - 900_000);
    return [
      {
        id: 'init-alert-1',
        timestamp: initD.getTime(),
        timeLabel: initD.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        dateLabel: formatFullDate(initD),
        fullDateTimeLabel: formatFullDateTime(initD),
        conveyorId: 'conv-medium-01',
        conveyorSize: 'medium',
        condition: 'NORMAL',
        previousCondition: 'NORMAL',
        triggeredParameter: 'Baseline Reference',
        vibrationRms: 0.18,
        frequency: 21.4,
        amplitude: 0.31,
        temperature: 33.2,
        strainLoad: 121.0,
        recommendedAction: 'Continue automated monitoring during standard shift operation.',
        dataSource: 'SIMULATED DEMO DATA',
      },
    ];
  });

  const highestAlertRankRef = useRef<number>(0);
  const highestConditionRef = useRef<JointConditionLevel>('NORMAL');
  const detRef = useRef(deteriorationLevel);
  const modeRef = useRef(controlMode);
  const manualRef = useRef(manualInputs);
  const matRef = useRef(beltMaterialId);
  const thresholdsRef = useRef(thresholds);
  const activeSizeRef = useRef(activeConveyorSize);
  const conveyorsRef = useRef(conveyors);
  const recordCountRef = useRef(totalRecordCount);
  const resetEpochRef = useRef(resetEpoch);
  const isAdminRef = useRef(isAdmin);

  detRef.current = deteriorationLevel;
  modeRef.current = controlMode;
  manualRef.current = manualInputs;
  matRef.current = beltMaterialId;
  thresholdsRef.current = thresholds;
  activeSizeRef.current = activeConveyorSize;
  conveyorsRef.current = conveyors;
  recordCountRef.current = totalRecordCount;
  resetEpochRef.current = resetEpoch;
  isAdminRef.current = isAdmin;

  const persistMonitoringState = useCallback(
    async (patch: Partial<MonitoringState>) => {
      if (!isAdminRef.current) return;
      try {
        const nextPayload = {
          activeConveyorSize: patch.activeConveyorSize ?? activeSizeRef.current,
          controlMode: patch.controlMode ?? modeRef.current,
          beltMaterialId: patch.beltMaterialId ?? matRef.current,
          deteriorationLevel: Math.round(patch.deteriorationLevel ?? detRef.current),
          manualInputs: patch.manualInputs ?? manualRef.current,
          resetEpoch: patch.resetEpoch ?? resetEpochRef.current,
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'monitoringState', 'main'), nextPayload, { merge: true });
      } catch (err) {
        console.warn('Could not persist monitoring state to cloud:', err);
      }
    },
    []
  );

  const setActiveConveyorSize = useCallback(
    (size: ConveyorSize) => {
      setActiveConveyorSizeState(size);
      if (isAdminRef.current) {
        void persistMonitoringState({ activeConveyorSize: size });
      }
    },
    [persistMonitoringState]
  );

  const setControlMode = useCallback(
    (mode: MonitoringControlMode) => {
      setControlModeState(mode);
      if (isAdminRef.current) {
        void persistMonitoringState({ controlMode: mode });
      }
    },
    [persistMonitoringState]
  );

  const setBeltMaterialId = useCallback(
    (id: BeltMaterialId) => {
      setBeltMaterialIdState(id);
      if (isAdminRef.current) {
        void persistMonitoringState({ beltMaterialId: id });
      }
    },
    [persistMonitoringState]
  );

  const setDeteriorationLevel = useCallback(
    (val: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(val)));
      setDeteriorationLevelState(clamped);
      if (isAdminRef.current) {
        void persistMonitoringState({ deteriorationLevel: clamped });
      }
    },
    [persistMonitoringState]
  );

  const saveManualInputsToCloud = useCallback(
    async (next: ManualInputsState) => {
      setManualInputs(next);
      if (isAdminRef.current) {
        await persistMonitoringState({ manualInputs: next });
      }
    },
    [persistMonitoringState]
  );

  const addLocalReport = useCallback((r: ManagementReport) => {
    setLocalReports((prev) => [r, ...prev]);
  }, []);

  const updateLocalReportStatus = useCallback((id: string, status: ManagementReport['status']) => {
    setLocalReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  }, []);

  const refreshPublicData = useCallback(async () => {
    try {
      let anyCloudDoc = false;
      const [
        cfgSnap,
        thrMainSnap,
        thrSmallSnap,
        thrMedSnap,
        thrLargeSnap,
        annSnap,
        compSnap,
        convSnap,
        sensSnap,
        teamSnap,
        locSnap,
      ] = await Promise.all([
        getDoc(doc(db, 'siteConfig', 'main')).catch(() => null),
        getDoc(doc(db, 'thresholds', 'main')).catch(() => null),
        getDoc(doc(db, 'thresholds', 'small')).catch(() => null),
        getDoc(doc(db, 'thresholds', 'medium')).catch(() => null),
        getDoc(doc(db, 'thresholds', 'large')).catch(() => null),
        getDocs(query(collection(db, 'announcements'), limit(40))).catch(() => null),
        getDocs(query(collection(db, 'targetCompanies'), orderBy('order'), limit(30))).catch(() => null),
        getDocs(query(collection(db, 'conveyors'), limit(60))).catch(() => null),
        getDocs(query(collection(db, 'sensors'), limit(120))).catch(() => null),
        getDocs(query(collection(db, 'teamMembers'), orderBy('order'), limit(30))).catch(() => null),
        getDocs(query(collection(db, 'industryLocations'), limit(150))).catch(() => null),
      ]);

      if (cfgSnap && cfgSnap.exists()) {
        anyCloudDoc = true;
        const d = cfgSnap.data() as Partial<SiteConfig>;
        setSiteConfig((prev) => ({
          ...prev,
          ...d,
          brandLogoUrl:
            d.brandLogoUrl && d.brandLogoUrl.includes('Splice_Sense_3X_Futuristic_Logo')
              ? d.brandLogoUrl
              : prev.brandLogoUrl,
        }));
      }

      const mergeThr = (base: ThresholdsConfig, snap: typeof thrMainSnap): ThresholdsConfig => {
        if (!snap || !snap.exists()) return base;
        anyCloudDoc = true;
        const d = snap.data() as Partial<ThresholdsConfig>;
        return {
          ...base,
          ...d,
          vibration: d.vibration ? { ...base.vibration, ...d.vibration } : base.vibration,
          frequency: d.frequency ? { ...base.frequency, ...d.frequency } : base.frequency,
          amplitude: d.amplitude ? { ...base.amplitude, ...d.amplitude } : base.amplitude,
          temperature: d.temperature ? { ...base.temperature, ...d.temperature } : base.temperature,
        };
      };

      setSizeThresholds((prev) => {
        const mainFallback = mergeThr(prev.medium, thrMainSnap);
        return {
          small: mergeThr(prev.small, thrSmallSnap),
          medium: thrMedSnap?.exists() ? mergeThr(prev.medium, thrMedSnap) : mainFallback,
          large: mergeThr(prev.large, thrLargeSnap),
        };
      });

      if (annSnap && !annSnap.empty) {
        anyCloudDoc = true;
        setAnnouncements(
          annSnap.docs.map((x) => {
            const data = x.data();
            return {
              id: x.id,
              title: String(data.title || ''),
              date: String(data.date || ''),
              description: String(data.description || ''),
              priority: (data.priority as AnnouncementItem['priority']) || 'Standard',
            };
          })
        );
      }
      if (compSnap && !compSnap.empty) {
        anyCloudDoc = true;
        setTargetCompanies(
          compSnap.docs.map((x) => {
            const data = x.data();
            const fallback = DEFAULT_TARGET_COMPANIES.find((c) => c.id === x.id);
            return {
              id: x.id,
              name: String(data.name || ''),
              sector: String(data.sector || ''),
              row: (data.row === 2 ? 2 : 1) as 1 | 2,
              order: Number(data.order || 0),
              accentColor: String(data.accentColor || '#0ea5e9'),
              logoUrl: String(data.logoUrl || ''),
              shortMark: String(data.shortMark || String(data.name || '').slice(0, 4).toUpperCase()),
              headquarters: fallback?.headquarters,
              conveyorUse: fallback?.conveyorUse,
              searchQuery: fallback?.searchQuery || `${String(data.name || '')} conveyor belt system`,
            };
          })
        );
      }
      if (convSnap && !convSnap.empty) {
        anyCloudDoc = true;
        setConveyors(
          convSnap.docs
            .map((x) => {
              const data = x.data();
              return {
                id: x.id,
                name: String(data.name || ''),
                size: (data.size as ConveyorSize) || 'medium',
                lengthMeters: Number(data.lengthMeters || 100),
                beltWidthMm: Number(data.beltWidthMm || 1000),
                beltSpeedMps: Number(data.beltSpeedMps || 3.0),
                material: String(data.material || 'Bulk Ore'),
                spliceCount: Number(data.spliceCount || 1),
                location: String(data.location || ''),
                description: String(data.description || ''),
              };
            })
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      }
      if (sensSnap && !sensSnap.empty) {
        anyCloudDoc = true;
        setSensors(
          sensSnap.docs
            .map((x) => {
              const data = x.data();
              return {
                id: x.id,
                sensorId: String(data.sensorId || x.id),
                conveyorId: String(data.conveyorId || 'conv-medium-01'),
                conveyorSize: (data.conveyorSize as ConveyorSize) || 'medium',
                type: (data.type as SensorConfig['type']) || 'vibration',
                label: String(data.label || data.sensorId || ''),
                location: String(data.location || ''),
                unit: String(data.unit || ''),
                positionRatio: Number(data.positionRatio ?? 0.5),
                side: (data.side as SensorConfig['side']) || 'left',
                status: (data.status as SensorConfig['status']) || 'Active',
              };
            })
            .sort((a, b) => a.sensorId.localeCompare(b.sensorId))
        );
      }
      if (teamSnap && !teamSnap.empty) {
        anyCloudDoc = true;
        setTeamMembers(
          teamSnap.docs.map((x) => {
            const data = x.data();
            return {
              id: x.id,
              name: String(data.name || ''),
              role: String(data.role || ''),
              description: String(data.description || ''),
              photoUrl: String(data.photoUrl || ''),
              order: Number(data.order || 0),
            };
          })
        );
      }
      if (locSnap && !locSnap.empty) {
        anyCloudDoc = true;
        const cloudLocs = locSnap.docs.map((x) => {
          const data = x.data();
          return {
            id: x.id,
            company: String(data.company || ''),
            facility: String(data.facility || ''),
            country: String(data.country || ''),
            region: String(data.region || ''),
            lat: Number(data.lat || 0),
            lng: Number(data.lng || 0),
            category: data.category as IndustryLocation['category'],
            conveyorApplication: String(data.conveyorApplication || ''),
            source: String(data.source || ''),
            verificationStatus: data.verificationStatus as IndustryLocation['verificationStatus'],
          };
        });
        const existingIds = new Set(cloudLocs.map((l) => l.id));
        const extras = getFullIndustryCatalog().filter((d) => !existingIds.has(d.id));
        setIndustryLocations([...cloudLocs, ...extras]);
      }
      setDataSyncedFromCloud(anyCloudDoc);
    } catch (err) {
      console.warn('Could not fully sync public records from Firestore; using defaults.', err);
    }
  }, []);

  // Subscribe live to shared monitoringState/main so viewers immediately see editor changes
  useEffect(() => {
    const unsubState = onSnapshot(
      doc(db, 'monitoringState', 'main'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data() as Partial<MonitoringState>;
        if (d.activeConveyorSize) setActiveConveyorSizeState(d.activeConveyorSize);
        if (d.controlMode) setControlModeState(d.controlMode);
        if (d.beltMaterialId) setBeltMaterialIdState(d.beltMaterialId);
        if (typeof d.deteriorationLevel === 'number') {
          setDeteriorationLevelState(Math.max(0, Math.min(100, d.deteriorationLevel)));
        }
        if (d.manualInputs) {
          setManualInputs((prev) => ({ ...prev, ...d.manualInputs }));
        }
        if (typeof d.resetEpoch === 'number' && d.resetEpoch > resetEpochRef.current) {
          // Editor explicitly triggered a global reset — reset record counter & alert sequence
          setResetEpoch(d.resetEpoch);
          resetEpochRef.current = d.resetEpoch;
          recordCountRef.current = 1;
          setTotalRecordCount(1);
          writeStoredCounter(1, d.resetEpoch);
          highestAlertRankRef.current = 0;
          highestConditionRef.current = 'NORMAL';
          const conv =
            conveyorsRef.current.find((c) => c.size === (d.activeConveyorSize || activeSizeRef.current)) ||
            DEFAULT_CONVEYORS[1];
          setSamples([
            makeSampleFromInputs(
              conv.id,
              conv.size,
              thresholdsRef.current,
              d.beltMaterialId || matRef.current,
              inputsForDeterioration(d.deteriorationLevel ?? 16, thresholdsRef.current, conv.size, false),
              1,
              0
            ),
          ]);
          const initD = new Date();
          setAlerts([
            {
              id: `reset-alert-${Date.now()}`,
              timestamp: initD.getTime(),
              timeLabel: initD.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              dateLabel: formatFullDate(initD),
              fullDateTimeLabel: formatFullDateTime(initD),
              conveyorId: conv.id,
              conveyorSize: conv.size,
              condition: 'NORMAL',
              previousCondition: 'NORMAL',
              triggeredParameter: 'Counter Reset Baseline',
              vibrationRms: 0.18,
              frequency: 21.4,
              amplitude: 0.31,
              temperature: 32.0,
              strainLoad: thresholdsRef.current.strainBaselineKn || 120,
              recommendedAction: 'Monitoring sequence restarted from baseline.',
              dataSource: 'SIMULATED DEMO DATA',
            },
          ]);
        }
      },
      () => {
        // Ignore offline listener errors gracefully
      }
    );
    return () => unsubState();
  }, []);

  useEffect(() => {
    let active = true;
    testConnection().then((ok) => {
      if (active) setFirebaseOnline(ok);
    });
    refreshPublicData();

    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u && u.emailVerified) {
        const emailLower = (u.email || '').toLowerCase();
        if (emailLower === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
          setIsAdmin(true);
        } else {
          try {
            const [adminUidDoc, adminEmailDoc] = await Promise.all([
              getDoc(doc(db, 'admins', u.uid)).catch(() => null),
              emailLower ? getDoc(doc(db, 'adminEmails', emailLower)).catch(() => null) : Promise.resolve(null),
            ]);
            setIsAdmin(Boolean(adminUidDoc?.exists() || adminEmailDoc?.exists()));
          } catch {
            setIsAdmin(false);
          }
        }
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [refreshPublicData]);

  const seedInitialDataToFirestore = useCallback(async () => {
    if (!isAdmin) throw new Error('Authorized editor verification required.');
    const ts = serverTimestamp();

    await setDoc(doc(db, 'siteConfig', 'main'), { ...DEFAULT_SITE_CONFIG, updatedAt: ts });
    await setDoc(doc(db, 'thresholds', 'main'), { ...DEFAULT_SIZE_THRESHOLDS.medium, updatedAt: ts });
    await setDoc(doc(db, 'thresholds', 'small'), { ...DEFAULT_SIZE_THRESHOLDS.small, updatedAt: ts });
    await setDoc(doc(db, 'thresholds', 'medium'), { ...DEFAULT_SIZE_THRESHOLDS.medium, updatedAt: ts });
    await setDoc(doc(db, 'thresholds', 'large'), { ...DEFAULT_SIZE_THRESHOLDS.large, updatedAt: ts });
    await setDoc(doc(db, 'monitoringState', 'main'), {
      activeConveyorSize: activeSizeRef.current,
      controlMode: modeRef.current,
      beltMaterialId: matRef.current,
      deteriorationLevel: detRef.current,
      manualInputs: manualRef.current,
      resetEpoch: resetEpochRef.current,
      updatedAt: ts,
    });

    const b1 = writeBatch(db);
    DEFAULT_ANNOUNCEMENTS.forEach((a) => {
      const { id, ...rest } = a;
      b1.set(doc(db, 'announcements', id), { ...rest, updatedAt: ts });
    });
    DEFAULT_TARGET_COMPANIES.forEach((c) => {
      const { id, ...rest } = c;
      b1.set(doc(db, 'targetCompanies', id), {
        name: rest.name,
        sector: rest.sector,
        row: rest.row,
        order: rest.order,
        accentColor: rest.accentColor,
        logoUrl: rest.logoUrl,
        shortMark: rest.shortMark,
        updatedAt: ts,
      });
    });
    DEFAULT_CONVEYORS.forEach((c) => {
      const { id, ...rest } = c;
      b1.set(doc(db, 'conveyors', id), { ...rest, updatedAt: ts });
    });
    await b1.commit();

    const b2 = writeBatch(db);
    DEFAULT_SENSORS.forEach((s) => {
      const { id, ...rest } = s;
      b2.set(doc(db, 'sensors', id), { ...rest, updatedAt: ts });
    });
    DEFAULT_TEAM_MEMBERS.forEach((m) => {
      const { id, ...rest } = m;
      b2.set(doc(db, 'teamMembers', id), { ...rest, updatedAt: ts });
    });
    DEFAULT_INDUSTRY_LOCATIONS.forEach((l) => {
      const { id, ...rest } = l;
      b2.set(doc(db, 'industryLocations', id), { ...rest, updatedAt: ts });
    });
    await b2.commit();

    await setDoc(doc(db, 'auditLogs', `seed-${Date.now()}`), {
      actorUid: auth.currentUser?.uid || 'unknown',
      actorEmail: auth.currentUser?.email || '',
      section: 'System',
      action: 'Initialize Seed Records',
      details: 'Seeded SpliceSense-3X defaults including per-size thresholds and expanded global sites.',
      createdAt: serverTimestamp(),
    });

    await refreshPublicData();
  }, [isAdmin, refreshPublicData]);

  const applyPreset = useCallback(
    (stage: JointConditionLevel) => {
      const thr = thresholdsRef.current;
      const pctMap: Record<JointConditionLevel, number> = {
        NORMAL: 16,
        EARLY: 42,
        SEVERE: 68,
        CRITICAL: 94,
      };
      const det = pctMap[stage];
      setDeteriorationLevelState(det);
      const gen = inputsForDeterioration(det, thr, activeSizeRef.current, false);
      const nextManual: ManualInputsState = {
        pulleyDiameterM: gen.pulleyDiameterM,
        beltSpeedMps: gen.beltSpeedMps,
        tempRiseC: Math.round(gen.temperature - 28),
        vibrationRms: +gen.vibrationRms.toFixed(2),
        frequencyHz: Math.round(gen.frequency),
        amplitudeG: +gen.amplitude.toFixed(2),
        strainPctRated: Math.round(gen.strainPctRated),
      };
      setManualInputs(nextManual);
      if (isAdminRef.current) {
        void persistMonitoringState({
          deteriorationLevel: det,
          manualInputs: nextManual,
        });
      }
    },
    [persistMonitoringState]
  );

  // Progressive Joint Life Condition ticker
  useEffect(() => {
    if (!simRunning) return;
    const timer = window.setInterval(() => {
      setSimDay((prev) => {
        if (prev >= 100) {
          setSimRunning(false);
          return 100;
        }
        const nextDay = prev + 1;
        setDeteriorationLevelState(nextDay);
        if (isAdminRef.current) {
          void persistMonitoringState({ deteriorationLevel: nextDay });
        }
        return nextDay;
      });
    }, 1500);
    return () => window.clearInterval(timer);
  }, [simRunning, persistMonitoringState]);

  const startSim100 = useCallback(() => {
    setControlMode('automatic');
    setIsMonitoring(true);
    setSimRunning(true);
  }, [setControlMode]);

  const pauseSim100 = useCallback(() => setSimRunning(false), []);

  const nextSimDay = useCallback(() => {
    setSimDay((prev) => {
      const next = Math.min(100, prev + 1);
      setDeteriorationLevel(next);
      return next;
    });
  }, [setDeteriorationLevel]);

  const resetSim100 = useCallback(() => {
    setSimRunning(false);
    setSimDay(1);
    setDeteriorationLevel(10);
  }, [setDeteriorationLevel]);

  // Continuous simulated telemetry ticker (record number continues indefinitely until Admin resets)
  useEffect(() => {
    if (!isMonitoring || dataSourceMode !== 'SIMULATED DEMO DATA') return;

    const timer = window.setInterval(() => {
      const size = activeSizeRef.current;
      const conv = conveyorsRef.current.find((c) => c.size === size) || DEFAULT_CONVEYORS[1];
      const thr = thresholdsRef.current;

      let nextInputs;
      if (modeRef.current === 'manual') {
        const m = manualRef.current;
        nextInputs = {
          pulleyDiameterM: m.pulleyDiameterM,
          beltSpeedMps: m.beltSpeedMps,
          vibrationRms: Math.max(0.05, m.vibrationRms + (Math.random() - 0.5) * 0.015),
          frequency: Math.max(8, m.frequencyHz + (Math.random() - 0.5) * 0.8),
          amplitude: Math.max(0.1, m.amplitudeG + (Math.random() - 0.5) * 0.02),
          temperature: Math.max(24, 28 + m.tempRiseC + (Math.random() - 0.5) * 0.4),
          strainPctRated: Math.max(10, Math.min(100, m.strainPctRated + (Math.random() - 0.5) * 0.8)),
        };
      } else {
        nextInputs = inputsForDeterioration(detRef.current, thr, size, true);
      }

      const nextRecordNum = recordCountRef.current + 1;
      recordCountRef.current = nextRecordNum;
      setTotalRecordCount(nextRecordNum);
      writeStoredCounter(nextRecordNum, resetEpochRef.current);

      const next = makeSampleFromInputs(conv.id, size, thr, matRef.current, nextInputs, nextRecordNum, 0);

      setMonitoringDurationSec((s) => s + 1.5);
      setSamples((prev) => {
        const updated = [...prev, next];
        return updated.length > 240 ? updated.slice(updated.length - 240) : updated;
      });

      // Strictly gradual monotonic alert progression (NORMAL -> EARLY -> SEVERE -> CRITICAL)
      const rank = CONDITION_RANK[next.condition];
      if (rank > highestAlertRankRef.current) {
        const cls = classifyJointCondition(
          {
            vibrationRms: next.vibrationRms,
            frequency: next.frequency,
            amplitude: next.amplitude,
            temperature: next.temperature,
            strainLoad: next.strainLoad,
          },
          thr
        );
        const event: AlertEvent = {
          id: `alt-${Date.now()}-${nextRecordNum}`,
          timestamp: next.timestamp,
          timeLabel: next.timeLabel,
          dateLabel: next.dateLabel,
          fullDateTimeLabel: next.fullDateTimeLabel,
          conveyorId: conv.id,
          conveyorSize: size,
          condition: next.condition,
          previousCondition: highestConditionRef.current,
          triggeredParameter:
            cls.triggeredParams.map((p) => p.parameter).join(', ') || 'Stage Threshold Crossed',
          vibrationRms: next.vibrationRms,
          frequency: next.frequency,
          amplitude: next.amplitude,
          temperature: next.temperature,
          strainLoad: next.strainLoad,
          recommendedAction: cls.recommendedAction,
          dataSource: 'SIMULATED DEMO DATA',
        };
        highestAlertRankRef.current = rank;
        highestConditionRef.current = next.condition;
        setAlerts((prev) => [event, ...prev].slice(0, 80));
      }
    }, 1500);

    return () => window.clearInterval(timer);
  }, [isMonitoring, dataSourceMode]);

  const startMonitoring = useCallback(() => {
    setDataSourceMode('SIMULATED DEMO DATA');
    setIsMonitoring(true);
  }, []);
  const pauseMonitoring = useCallback(() => setIsMonitoring(false), []);
  const resumeMonitoring = useCallback(() => setIsMonitoring(true), []);

  const restartAutoCycle = useCallback(() => {
    setControlMode('automatic');
    setSimDay(1);
    setDeteriorationLevel(12);
    setSimRunning(true);
    setIsMonitoring(true);
  }, [setControlMode, setDeteriorationLevel]);

  // Reset counter & alert progression (Admin-only operation persisted via resetEpoch)
  const resetDemo = useCallback(() => {
    if (!isAdminRef.current) return;
    const conv =
      conveyorsRef.current.find((c) => c.size === activeSizeRef.current) || DEFAULT_CONVEYORS[1];
    const nextEpoch = Date.now();
    setSimRunning(false);
    setSimDay(1);
    setDeteriorationLevelState(16);
    setMonitoringDurationSec(0);
    setControlModeState('automatic');
    setResetEpoch(nextEpoch);
    resetEpochRef.current = nextEpoch;
    recordCountRef.current = 1;
    setTotalRecordCount(1);
    writeStoredCounter(1, nextEpoch);
    highestAlertRankRef.current = 0;
    highestConditionRef.current = 'NORMAL';
    setSamples([
      makeSampleFromInputs(
        conv.id,
        activeSizeRef.current,
        thresholdsRef.current,
        matRef.current,
        inputsForDeterioration(16, thresholdsRef.current, activeSizeRef.current, false),
        1,
        0
      ),
    ]);
    const nowD = new Date();
    setAlerts([
      {
        id: `reset-${nextEpoch}`,
        timestamp: nowD.getTime(),
        timeLabel: nowD.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        dateLabel: formatFullDate(nowD),
        fullDateTimeLabel: formatFullDateTime(nowD),
        conveyorId: conv.id,
        conveyorSize: activeSizeRef.current,
        condition: 'NORMAL',
        previousCondition: 'NORMAL',
        triggeredParameter: 'Counter Reset Baseline',
        vibrationRms: 0.18,
        frequency: 21.4,
        amplitude: 0.31,
        temperature: 32.0,
        strainLoad: thresholdsRef.current.strainBaselineKn || 120,
        recommendedAction: 'Monitoring sequence restarted from baseline.',
        dataSource: 'SIMULATED DEMO DATA',
      },
    ]);
    setIsMonitoring(true);
    void persistMonitoringState({
      controlMode: 'automatic',
      deteriorationLevel: 16,
      resetEpoch: nextEpoch,
    });
  }, [persistMonitoringState]);

  const clearAlerts = useCallback(() => {
    if (!isAdminRef.current) return;
    highestAlertRankRef.current = 0;
    highestConditionRef.current = 'NORMAL';
    setAlerts([]);
  }, []);

  const latestSample =
    samples[samples.length - 1] ||
    makeSampleFromInputs(
      'conv-medium-01',
      activeConveyorSize,
      thresholds,
      beltMaterialId,
      inputsForDeterioration(deteriorationLevel, thresholds, activeConveyorSize, false),
      totalRecordCount
    );

  const latestClassification = useMemo(
    () =>
      classifyJointCondition(
        {
          vibrationRms: latestSample.vibrationRms,
          frequency: latestSample.frequency,
          amplitude: latestSample.amplitude,
          temperature: latestSample.temperature,
          strainLoad: latestSample.strainLoad,
        },
        thresholds
      ),
    [latestSample, thresholds]
  );

  const value: AppDataContextValue = {
    authReady,
    user,
    isAdmin,
    isPrimaryAdmin,
    firebaseOnline,
    dataSyncedFromCloud,
    siteConfig,
    announcements,
    targetCompanies,
    conveyors,
    sensors,
    thresholds,
    sizeThresholds,
    teamMembers,
    industryLocations,
    localReports,
    addLocalReport,
    updateLocalReportStatus,
    refreshPublicData,
    seedInitialDataToFirestore,
    isMonitoring,
    startMonitoring,
    pauseMonitoring,
    resumeMonitoring,
    resetDemo,
    restartAutoCycle,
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
    deteriorationLevel,
    setDeteriorationLevel,
    dataSourceMode,
    setDataSourceMode,
    samples,
    latestSample,
    latestClassification,
    totalRecordCount,
    alerts,
    clearAlerts,
    monitoringDurationSec,
    hardwareConnected: false,
    resetEpoch,
    simDay,
    setSimDay,
    simRunning,
    startSim100,
    pauseSim100,
    nextSimDay,
    resetSim100,
    getConditionForDay: getGradualConditionForDay,
  };

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
};

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used inside AppDataProvider');
  return ctx;
}
