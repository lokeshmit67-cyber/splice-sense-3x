import React, { useEffect, useMemo, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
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
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calendar,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  sanitizeId,
  storage,
} from '../firebase';
import { useAppData } from '../context/AppDataContext';
import {
  AnnouncementItem,
  AuditLogItem,
  ConveyorConfig,
  ConveyorSize,
  IndustryLocation,
  ManagementReport,
  ReportStatus,
  SensorConfig,
  SiteConfig,
  TargetCompany,
  TeamMember,
  ThresholdsConfig,
} from '../types';
import { CONDITION_META, DEFAULT_SIZE_THRESHOLDS, formatFullDateTime } from '../data/defaults';
import {
  exportConditionArchiveCSV,
  exportConditionArchivePDF,
  exportManagementReportPDF,
} from '../utils/exportData';
import { GOOGLE_CALENDAR_URL, generateDateRangeAnalysis, getTodayIsoDate } from '../utils/history';

function shiftIsoDays(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, (d || 1) + deltaDays, 12, 0, 0);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

type AdminTab =
  | 'homepage'
  | 'sensors'
  | 'thresholds'
  | 'conveyors'
  | 'team'
  | 'map'
  | 'management'
  | 'history'
  | 'audit'
  | 'access';

const MONTH_OPTIONS = [
  { num: 0, label: 'Jan', full: 'January', days: 31 },
  { num: 1, label: 'Feb', full: 'February', days: 28 },
  { num: 2, label: 'Mar', full: 'March', days: 31 },
  { num: 3, label: 'Apr', full: 'April', days: 30 },
  { num: 4, label: 'May', full: 'May', days: 31 },
  { num: 5, label: 'Jun', full: 'June', days: 30 },
  { num: 6, label: 'Jul', full: 'July', days: 31 },
  { num: 7, label: 'Aug', full: 'August', days: 31 },
  { num: 8, label: 'Sep', full: 'September', days: 30 },
  { num: 9, label: 'Oct', full: 'October', days: 31 },
  { num: 10, label: 'Nov', full: 'November', days: 30 },
  { num: 11, label: 'Dec', full: 'December', days: 31 },
];

const STATUS_BADGE_CLASS: Record<ReportStatus, string> = {
  Pending: 'bg-orange-500/15 border-orange-500/40 text-orange-300',
  'Under Review': 'bg-sky-500/15 border-sky-500/40 text-sky-300',
  'Maintenance Scheduled': 'bg-amber-500/15 border-amber-500/40 text-amber-300',
  Resolved: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
};

async function writeAuditLog(section: string, action: string, details: string) {
  const id = `log-${Date.now()}-${Math.floor(Math.random() * 999)}`;
  await setDoc(doc(db, 'auditLogs', id), {
    actorUid: auth.currentUser?.uid || 'unknown',
    actorEmail: (auth.currentUser?.email || '').slice(0, 160),
    section: section.slice(0, 80),
    action: action.slice(0, 120),
    details: details.slice(0, 600),
    createdAt: serverTimestamp(),
  });
}

async function uploadImageToStorage(file: File, folder: string): Promise<string> {
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
  if (!allowed.includes(file.type)) {
    throw new Error('Only PNG, JPEG, WebP, or SVG image files are permitted.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Image must be 2 MB or smaller.');
  }
  const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storageRef = ref(storage, `${folder}/${safeName}`);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}

export const AdminPage: React.FC = () => {
  const {
    authReady,
    user,
    isAdmin,
    isPrimaryAdmin,
    siteConfig,
    announcements,
    targetCompanies,
    conveyors,
    sensors,
    thresholds,
    sizeThresholds,
    teamMembers,
    industryLocations,
    beltMaterialId,
    localReports,
    dataSyncedFromCloud,
    refreshPublicData,
    seedInitialDataToFirestore,
    resetDemo,
  } = useAppData();

  const [tab, setTab] = useState<AdminTab>('homepage');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Local editor states
  const [cfgDraft, setCfgDraft] = useState<SiteConfig>(siteConfig);
  const [thrSize, setThrSize] = useState<ConveyorSize>('medium');
  const [thrDraft, setThrDraft] = useState<ThresholdsConfig>(sizeThresholds.medium || thresholds);
  const [recipientsRaw, setRecipientsRaw] = useState('');
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  // Quick tier count generators
  const [quickSensorTier, setQuickSensorTier] = useState<ConveyorSize>('medium');
  const [quickSensorCount, setQuickSensorCount] = useState<number>(6);
  const [quickConvTier, setQuickConvTier] = useState<ConveyorSize>('medium');
  const [quickConvCount, setQuickConvCount] = useState<number>(3);
  const [quickConvLength, setQuickConvLength] = useState<number>(240);

  // Delegated editor access list (strictly primary super-admin)
  const [delegatedEmails, setDelegatedEmails] = useState<{ email: string; note: string; addedBy: string }[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminNote, setNewAdminNote] = useState('');

  // Management Reports (Admin tab — view only)
  const [reports, setReports] = useState<ManagementReport[]>([]);

  // Condition Archive (Calendar Date-Range Analysis)
  const [histTier, setHistTier] = useState<'all' | ConveyorSize>('all');
  const [histYear, setHistYear] = useState<number>(2026);
  const [histFrom, setHistFrom] = useState<string>('2026-10-10');
  const [histTo, setHistTo] = useState<string>('2026-12-31');
  const [histConveyorId, setHistConveyorId] = useState<string>(conveyors[1]?.id || conveyors[0]?.id || 'conv-medium-01');

  // New Announcement form
  const [newAnn, setNewAnn] = useState<Omit<AnnouncementItem, 'id'>>({
    title: '',
    date: new Date().toISOString().slice(0, 10),
    description: '',
    priority: 'Standard',
  });

  // New Sensor form
  const [newSensor, setNewSensor] = useState<Omit<SensorConfig, 'id'>>({
    sensorId: 'VIB-N1',
    conveyorId: conveyors[0]?.id || 'conv-small-01',
    conveyorSize: 'small',
    type: 'vibration',
    label: 'New Vibration Sensor',
    location: 'Splice Monitoring Frame',
    unit: 'g RMS',
    positionRatio: 0.5,
    side: 'left',
    status: 'Active',
  });

  // New Conveyor form
  const [newConv, setNewConv] = useState<Omit<ConveyorConfig, 'id'>>({
    name: '',
    size: 'medium',
    lengthMeters: 180,
    beltWidthMm: 1200,
    beltSpeedMps: 3.5,
    material: 'Iron Ore',
    spliceCount: 2,
    location: '',
    description: '',
  });

  // New Team Member form
  const [newMember, setNewMember] = useState<Omit<TeamMember, 'id'>>({
    name: '',
    role: 'Project Team Member',
    description: '',
    photoUrl: '',
    order: teamMembers.length + 1,
  });

  // New Map Location form
  const [newLoc, setNewLoc] = useState<Omit<IndustryLocation, 'id'>>({
    company: '',
    facility: '',
    country: 'India',
    region: '',
    lat: 20.5937,
    lng: 78.9629,
    category: 'Mining',
    conveyorApplication: '',
    source: 'Admin-verified entry',
    verificationStatus: 'Admin-added location',
  });

  useEffect(() => setCfgDraft(siteConfig), [siteConfig]);
  useEffect(() => setThrDraft(sizeThresholds[thrSize] || thresholds), [sizeThresholds, thrSize, thresholds]);

  useEffect(() => {
    if (!isAdmin) return;
    getDoc(doc(db, 'adminConfig', 'recipients'))
      .then((snap) => {
        if (snap.exists()) {
          const emails = snap.data().emails;
          if (Array.isArray(emails)) setRecipientsRaw(emails.join(', '));
        }
      })
      .catch(() => {});

    getDocs(query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(40)))
      .then((snap) => {
        setAuditLogs(
          snap.docs.map((d) => {
            const x = d.data();
            const ts = x.createdAt?.toDate ? x.createdAt.toDate().toLocaleString() : '—';
            return {
              id: d.id,
              actorUid: String(x.actorUid || ''),
              actorEmail: String(x.actorEmail || ''),
              section: String(x.section || ''),
              action: String(x.action || ''),
              details: String(x.details || ''),
              createdAtLabel: ts,
            };
          })
        );
      })
      .catch(() => {});

    if (isPrimaryAdmin) {
      getDocs(collection(db, 'adminEmails'))
        .then((snap) => {
          setDelegatedEmails(
            snap.docs.map((d) => {
              const x = d.data();
              return {
                email: String(x.email || d.id),
                note: String(x.note || ''),
                addedBy: String(x.addedBy || ''),
              };
            })
          );
        })
        .catch(() => {});
    }

  }, [isAdmin, isPrimaryAdmin, tab]);

  // Real-time listener for incoming worker maintenance reports across all tabs
  useEffect(() => {
    if (!isAdmin) return;
    const q = query(collection(db, 'managementReports'), limit(60));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const rows: ManagementReport[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            conveyorId: String(data.conveyorId || ''),
            department: String(data.department || ''),
            issueTitle: String(data.issueTitle || ''),
            jointCondition: data.jointCondition || 'EARLY',
            detectedFault: String(data.detectedFault || ''),
            severity: data.severity || 'Moderate',
            readingsSummary: String(data.readingsSummary || ''),
            reportDateTime: String(data.reportDateTime || ''),
            description: String(data.description || ''),
            recommendedAction: String(data.recommendedAction || ''),
            attachedReportRef: String(data.attachedReportRef || ''),
            status: (data.status as ReportStatus) || 'Pending',
            submittedByUid: String(data.submittedByUid || ''),
            submittedByEmail: String(data.submittedByEmail || ''),
            dataSource: 'SIMULATED DEMO DATA',
          };
        });
        rows.sort((a, b) => b.id.localeCompare(a.id));
        setReports(rows);
      },
      () => {
        // Keep existing cached reports if offline/denied
      }
    );
    return () => unsubscribe();
  }, [isAdmin]);

  // Merge cloud reports with any locally submitted fallback reports (deduplicated)
  const mergedReports = useMemo(() => {
    const byId = new Map<string, ManagementReport>();
    for (const r of reports) byId.set(r.id, r);
    for (const r of localReports) {
      if (!byId.has(r.id)) byId.set(r.id, r);
    }
    return Array.from(byId.values()).sort((a, b) => b.id.localeCompare(a.id));
  }, [reports, localReports]);

  const pendingReportCount = useMemo(
    () => mergedReports.filter((r) => r.status === 'Pending').length,
    [mergedReports]
  );

  // Filter Condition Archive conveyors by chosen Small / Medium / Large tier
  const filteredArchiveConveyors = useMemo(
    () => (histTier === 'all' ? conveyors : conveyors.filter((c) => c.size === histTier)),
    [conveyors, histTier]
  );

  useEffect(() => {
    if (
      filteredArchiveConveyors.length > 0 &&
      !filteredArchiveConveyors.some((c) => c.id === histConveyorId)
    ) {
      setHistConveyorId(filteredArchiveConveyors[0].id);
    }
  }, [filteredArchiveConveyors, histConveyorId]);

  const selectedHistConveyor = useMemo(
    () =>
      filteredArchiveConveyors.find((c) => c.id === histConveyorId) ||
      filteredArchiveConveyors[0] ||
      conveyors[0],
    [filteredArchiveConveyors, histConveyorId, conveyors]
  );

  const rangeAnalysis = useMemo(() => {
    if (!selectedHistConveyor) return null;
    const thrForConv = sizeThresholds[selectedHistConveyor.size] || thresholds;
    return generateDateRangeAnalysis(histFrom, histTo, selectedHistConveyor, thrForConv, beltMaterialId);
  }, [histFrom, histTo, selectedHistConveyor, sizeThresholds, thresholds, beltMaterialId]);

  const todayIso = useMemo(() => getTodayIsoDate(), []);
  const archivePresets = useMemo(
    () => [
      { id: '7d', label: 'Last 7 Days', from: shiftIsoDays(todayIso, -6), to: todayIso },
      { id: '30d', label: 'Last 30 Days', from: shiftIsoDays(todayIso, -29), to: todayIso },
      { id: '90d', label: 'Last 90 Days', from: shiftIsoDays(todayIso, -89), to: todayIso },
      { id: '12m', label: '12 Months (Full Year)', from: `${histYear}-01-01`, to: `${histYear}-12-31` },
    ],
    [todayIso, histYear]
  );

  const activeMonthIndex = useMemo(() => {
    for (const m of MONTH_OPTIONS) {
      const mm = String(m.num + 1).padStart(2, '0');
      const isLeap = (histYear % 4 === 0 && histYear % 100 !== 0) || histYear % 400 === 0;
      const lastDay = m.num === 1 && isLeap ? 29 : m.days;
      if (histFrom === `${histYear}-${mm}-01` && histTo === `${histYear}-${mm}-${String(lastDay).padStart(2, '0')}`) {
        return m.num;
      }
    }
    return -1;
  }, [histFrom, histTo, histYear]);

  const notify = (msg: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
  };
  const fail = (err: unknown) => {
    setStatusMsg(null);
    setErrorMsg(err instanceof Error ? err.message : String(err));
  };

  const handleLogin = async () => {
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      fail(err);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setBusy(true);
    try {
      await fn();
      await refreshPublicData();
      notify(successText);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  // Unauthenticated or Non-Admin Gate
  if (!authReady) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center text-slate-400 text-sm">
        Checking administrator session...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20">
        <div className="bg-[#0f1e35] border border-slate-700/80 rounded-xl p-8 space-y-6 text-center">
          <div className="mx-auto h-14 w-14 rounded-xl bg-orange-500/15 border border-orange-500/40 flex items-center justify-center text-orange-400">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-bold text-white tracking-wide">
              ADMINISTRATOR LOGIN
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Administrative controls are protected by Firebase Authentication. Public visitors have view-only access.
            </p>
          </div>

          {user && !isAdmin && (
            <div className="bg-red-500/12 border border-red-500/40 rounded-lg p-3.5 text-xs text-red-200 text-left space-y-1">
              <p className="font-semibold">Access Restricted</p>
              <p>
                Signed in as <span className="font-mono">{user.email}</span>, which is not authorized for administrator edits. Sign in with the authorized administrator Google account (<span className="font-mono">{BOOTSTRAP_ADMIN_EMAIL}</span>).
              </p>
            </div>
          )}

          {errorMsg && (
            <div className="bg-red-500/12 border border-red-500/40 rounded-lg p-3 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col gap-3">
            {!user ? (
              <button
                type="button"
                onClick={handleLogin}
                className="w-full py-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                Sign in with Authorized Google Account
              </button>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-3 rounded-lg border border-slate-600 hover:border-slate-400 text-slate-200 font-semibold text-sm transition-colors cursor-pointer"
              >
                Sign Out
              </button>
            )}
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            No passwords are stored in client code. All write operations are validated by Firestore Security Rules using verified Firebase ID tokens.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
            <ShieldCheck className="w-4 h-4" />
            Verified Administrator · {user.email}
          </div>
          <h1 className="font-display text-4xl font-bold text-white tracking-wide">
            ADMINISTRATION DASHBOARD
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!dataSyncedFromCloud && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => seedInitialDataToFirestore(),
                  'Initial SpliceSense-3X records written to Firestore!'
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              Initialize Sample Data
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              resetDemo();
              notify('Global monitoring record counter reset to #1 and alert history restarted.');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-orange-500/40 bg-orange-500/10 hover:bg-orange-500/20 text-orange-300 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Live Record #
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-200 text-xs font-medium cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {statusMsg && (
        <div className="bg-emerald-500/12 border border-emerald-500/40 rounded-lg px-4 py-3 text-sm text-emerald-200">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="bg-red-500/12 border border-red-500/40 rounded-lg px-4 py-3 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['homepage', 'Homepage'],
            ['sensors', 'Sensors'],
            ['thresholds', 'Thresholds'],
            ['conveyors', 'Conveyors'],
            ['team', 'Team'],
            ['map', 'Industry Map'],
            ['management', pendingReportCount > 0 ? `Management (${pendingReportCount})` : 'Management'],
            ['history', 'Condition Archive'],
            ['audit', 'Audit Log'],
            ...(isPrimaryAdmin ? [['access', 'Access Control'] as [AdminTab, string]] : []),
          ] as [AdminTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              tab === id
                ? id === 'access'
                  ? 'bg-orange-500 text-slate-950 border-orange-400'
                  : 'bg-sky-500 text-slate-950 border-sky-400'
                : id === 'management' && pendingReportCount > 0
                  ? 'bg-orange-500/15 border-orange-500/50 text-orange-200 hover:border-orange-400'
                  : 'bg-[#0f1e35] border-slate-800 text-slate-300 hover:border-slate-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB A: HOMEPAGE MANAGEMENT */}
      {tab === 'homepage' && (
        <div className="space-y-8">
          <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-6 space-y-5">
            <h2 className="font-display text-2xl font-bold text-white">
              Site Content, Assumptions & Impact Figures
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">Est. Companies</span>
                <input
                  type="number"
                  value={cfgDraft.companiesEstimate}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, companiesEstimate: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Workers Min / Conveyor</span>
                <input
                  type="number"
                  value={cfgDraft.workersPerConveyorMin}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, workersPerConveyorMin: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Workers Max / Conveyor</span>
                <input
                  type="number"
                  value={cfgDraft.workersPerConveyorMax}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, workersPerConveyorMax: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Downtime Scenario (Days)</span>
                <input
                  type="number"
                  value={cfgDraft.downtimeDaysScenario}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, downtimeDaysScenario: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
                />
              </label>

              <label className="space-y-1">
                <span className="text-slate-400">Baseline Downtime (days)</span>
                <input
                  type="number"
                  value={cfgDraft.baselineDowntimeDays}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, baselineDowntimeDays: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Monitored Downtime (days)</span>
                <input
                  type="number"
                  value={cfgDraft.monitoredDowntimeDays}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, monitoredDowntimeDays: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Baseline Maint. Cost Index</span>
                <input
                  type="number"
                  value={cfgDraft.baselineMaintenanceCost}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, baselineMaintenanceCost: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Monitored Maint. Cost Index</span>
                <input
                  type="number"
                  value={cfgDraft.monitoredMaintenanceCost}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, monitoredMaintenanceCost: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
                />
              </label>

              <label className="md:col-span-2 lg:col-span-4 space-y-1">
                <span className="text-slate-400">About Summary</span>
                <textarea
                  rows={2}
                  value={cfgDraft.aboutSummary}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, aboutSummary: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white text-sm"
                />
              </label>

              <label className="md:col-span-2 space-y-1">
                <span className="text-slate-400">Official Brand Logo Upload (Firebase Storage)</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const url = await uploadImageToStorage(f, 'branding');
                      setCfgDraft({ ...cfgDraft, brandLogoUrl: url });
                      notify('Logo uploaded to Firebase Storage. Click Save Configuration to publish.');
                    } catch (err) {
                      fail(err);
                    }
                  }}
                  className="w-full text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:bg-sky-500/20 file:text-sky-300"
                />
              </label>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(async () => {
                  try {
                    await setDoc(doc(db, 'siteConfig', 'main'), {
                      ...cfgDraft,
                      updatedAt: serverTimestamp(),
                    });
                    await writeAuditLog('Homepage', 'Update Site Config', `Updated downtime baseline ${cfgDraft.baselineDowntimeDays}d -> ${cfgDraft.monitoredDowntimeDays}d and assumptions.`);
                  } catch (err) {
                    handleFirestoreError(err, OperationType.WRITE, 'siteConfig/main');
                  }
                }, 'Homepage configuration saved and published.')
              }
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save Configuration
            </button>
          </div>

          {/* Private Notification Recipients */}
          <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">
              Management Notification Recipients (Private)
            </h2>
            <p className="text-xs text-slate-400">
              Stored in admin-only collection <span className="font-mono">adminConfig/recipients</span>. Not exposed to public visitors.
            </p>
            <input
              type="text"
              value={recipientsRaw}
              onChange={(e) => setRecipientsRaw(e.target.value)}
              placeholder="manager@plant.example, reliability@plant.example"
              className="w-full px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-sm text-white font-mono"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(async () => {
                  const emails = recipientsRaw
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .slice(0, 20);
                  await setDoc(doc(db, 'adminConfig', 'recipients'), {
                    emails,
                    updatedAt: serverTimestamp(),
                  });
                  await writeAuditLog('Homepage', 'Update Recipients', `Saved ${emails.length} management recipient address(es).`);
                }, 'Private recipients saved.')
              }
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save Recipients
            </button>
          </div>

          {/* Announcements CRUD */}
          <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Announcements</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <input
                placeholder="Announcement title"
                value={newAnn.title}
                onChange={(e) => setNewAnn({ ...newAnn, title: e.target.value })}
                className="md:col-span-2 px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
              />
              <input
                type="date"
                value={newAnn.date}
                onChange={(e) => setNewAnn({ ...newAnn, date: e.target.value })}
                className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
              />
              <select
                value={newAnn.priority}
                onChange={(e) => setNewAnn({ ...newAnn, priority: e.target.value as AnnouncementItem['priority'] })}
                className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
              >
                <option value="Standard">Standard</option>
                <option value="Important">Important</option>
                <option value="Urgent">Urgent</option>
              </select>
              <input
                placeholder="Short description"
                value={newAnn.description}
                onChange={(e) => setNewAnn({ ...newAnn, description: e.target.value })}
                className="md:col-span-3 px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
              />
              <button
                type="button"
                disabled={busy || !newAnn.title || !newAnn.description}
                onClick={() =>
                  runAction(async () => {
                    const id = sanitizeId(`ann-${Date.now()}`);
                    await setDoc(doc(db, 'announcements', id), {
                      ...newAnn,
                      updatedAt: serverTimestamp(),
                    });
                    await writeAuditLog('Homepage', 'Add Announcement', newAnn.title);
                    setNewAnn({ ...newAnn, title: '', description: '' });
                  }, 'Announcement added.')
                }
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>

            <div className="divide-y divide-slate-800">
              {announcements.map((a) => (
                <div key={a.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-white">{a.title}</p>
                    <p className="text-slate-400">{a.date} · {a.priority} · {a.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      runAction(async () => {
                        await deleteDoc(doc(db, 'announcements', a.id));
                        await writeAuditLog('Homepage', 'Delete Announcement', a.title);
                      }, 'Announcement deleted.')
                    }
                    className="text-red-400 hover:text-red-300 cursor-pointer shrink-0"
                    aria-label="Delete announcement"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Target Companies Logo Upload */}
          <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Target Companies & Logos</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {targetCompanies.map((c: TargetCompany) => (
                <div key={c.id} className="bg-[#091323] border border-slate-800 rounded-lg p-3 space-y-2 text-xs">
                  <p className="font-semibold text-white truncate">{c.name}</p>
                  <p className="text-slate-400 truncate">Row {c.row} · {c.sector}</p>
                  <label className="inline-flex items-center gap-1.5 text-sky-400 hover:text-sky-300 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Logo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        runAction(async () => {
                          const logoUrl = await uploadImageToStorage(f, 'company-logos');
                          await setDoc(doc(db, 'targetCompanies', c.id), {
                            name: c.name,
                            sector: c.sector,
                            row: c.row,
                            order: c.order,
                            accentColor: c.accentColor,
                            shortMark: c.shortMark,
                            logoUrl,
                            updatedAt: serverTimestamp(),
                          });
                          await writeAuditLog('Homepage', 'Upload Company Logo', `Updated logo for ${c.name}`);
                        }, `Uploaded logo for ${c.name}.`);
                      }}
                    />
                  </label>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB B: SENSORS */}
      {tab === 'sensors' && (
        <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-800 pb-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">Sensor Management</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Changing the sensor count per tier immediately updates the 3D conveyor animation, 2D layout, and Live Monitoring Data.
              </p>
            </div>

            {/* Quick Set Sensor Count per Tier */}
            <div className="flex flex-wrap items-end gap-2 bg-[#091323] border border-sky-500/30 rounded-xl p-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400 block">Tier</span>
                <select
                  value={quickSensorTier}
                  onChange={(e) => setQuickSensorTier(e.target.value as ConveyorSize)}
                  className="px-2.5 py-1.5 rounded bg-[#060d18] border border-slate-700 text-white"
                >
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 block">Sensor Count (1–18)</span>
                <input
                  type="number"
                  min={1}
                  max={18}
                  value={quickSensorCount}
                  onChange={(e) => setQuickSensorCount(Math.max(1, Math.min(18, Number(e.target.value) || 1)))}
                  className="w-24 px-2.5 py-1.5 rounded bg-[#060d18] border border-slate-700 text-white font-mono"
                />
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(async () => {
                    const batch = writeBatch(db);
                    const existingTier = sensors.filter((s) => s.conveyorSize === quickSensorTier);
                    existingTier.forEach((s) => batch.delete(doc(db, 'sensors', s.id)));

                    const tierChar = quickSensorTier === 'large' ? 'L' : quickSensorTier === 'medium' ? 'M' : 'S';
                    const tierConvs = conveyors.filter((c) => c.size === quickSensorTier);
                    const defaultConvId = tierConvs[0]?.id || `conv-${quickSensorTier}-01`;
                    const types: SensorConfig['type'][] = ['vibration', 'temperature', 'strain'];
                    const sides: SensorConfig['side'][] = ['left', 'right', 'top'];

                    for (let i = 0; i < quickSensorCount; i++) {
                      const t = types[i % 3];
                      const side = sides[i % 3];
                      const code = t === 'vibration' ? 'VIB' : t === 'temperature' ? 'TMP' : 'STR';
                      const num = Math.floor(i / 3) + 1;
                      const sensorId = `${code}-${tierChar}${num}`;
                      const docId = sanitizeId(`s-${code.toLowerCase()}-${quickSensorTier}-${num}`);
                      const posRatio =
                        quickSensorCount === 1
                          ? 0.5
                          : +(0.12 + (i / (quickSensorCount - 1)) * 0.76).toFixed(2);
                      const assignedConv =
                        tierConvs.length > 0 ? tierConvs[i % tierConvs.length].id : defaultConvId;

                      batch.set(doc(db, 'sensors', docId), {
                        sensorId,
                        conveyorId: assignedConv,
                        conveyorSize: quickSensorTier,
                        type: t,
                        label: `${t.charAt(0).toUpperCase() + t.slice(1)} Node ${num}`,
                        location: `Frame Station ${i + 1} · ${quickSensorTier.toUpperCase()} Tier`,
                        unit: t === 'vibration' ? 'g RMS' : t === 'temperature' ? '°C' : 'kN',
                        positionRatio: posRatio,
                        side,
                        status: 'Active',
                        updatedAt: serverTimestamp(),
                      });
                    }
                    await batch.commit();
                    await writeAuditLog(
                      'Sensors',
                      'Set Tier Sensor Count',
                      `Configured ${quickSensorCount} balanced sensor nodes for ${quickSensorTier.toUpperCase()} tier.`
                    );
                  }, `Updated ${quickSensorTier.toUpperCase()} tier to ${quickSensorCount} sensors — 3D & 2D animations updated!`)
                }
                className="px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-bold cursor-pointer"
              >
                Apply Count
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <input
              placeholder="Sensor ID"
              value={newSensor.sensorId}
              onChange={(e) => setNewSensor({ ...newSensor, sensorId: e.target.value })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
            />
            <select
              value={newSensor.conveyorSize}
              onChange={(e) => setNewSensor({ ...newSensor, conveyorSize: e.target.value as ConveyorSize })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
            >
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
            </select>
            <select
              value={newSensor.type}
              onChange={(e) => {
                const t = e.target.value as SensorConfig['type'];
                const unit = t === 'vibration' ? 'g RMS' : t === 'temperature' ? '°C' : 'kN';
                setNewSensor({ ...newSensor, type: t, unit });
              }}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
            >
              <option value="vibration">Vibration</option>
              <option value="temperature">Temperature</option>
              <option value="strain">Strain / Load</option>
            </select>
            <input
              placeholder="Installation location"
              value={newSensor.location}
              onChange={(e) => setNewSensor({ ...newSensor, location: e.target.value })}
              className="lg:col-span-2 px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
            />
            <button
              type="button"
              disabled={busy || !newSensor.sensorId}
              onClick={() =>
                runAction(async () => {
                  const id = sanitizeId(newSensor.sensorId);
                  await setDoc(doc(db, 'sensors', id), {
                    ...newSensor,
                    sensorId: id,
                    updatedAt: serverTimestamp(),
                  });
                  await writeAuditLog('Sensors', 'Add Sensor', `${id} (${newSensor.type}) on ${newSensor.conveyorSize}`);
                }, 'Sensor added.')
              }
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Sensor
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#091323] text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">ID</th>
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Location</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-200">
                {sensors.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-3 font-mono font-semibold text-white">{s.sensorId}</td>
                    <td className="py-2.5 px-3 uppercase">{s.conveyorSize}</td>
                    <td className="py-2.5 px-3 capitalize">{s.type}</td>
                    <td className="py-2.5 px-3 text-slate-400">{s.location}</td>
                    <td className="py-2.5 px-3">
                      <select
                        value={s.status}
                        onChange={(e) =>
                          runAction(async () => {
                            await setDoc(doc(db, 'sensors', s.id), {
                              sensorId: s.sensorId,
                              conveyorId: s.conveyorId,
                              conveyorSize: s.conveyorSize,
                              type: s.type,
                              label: s.label,
                              location: s.location,
                              unit: s.unit,
                              positionRatio: s.positionRatio,
                              side: s.side,
                              status: e.target.value,
                              updatedAt: serverTimestamp(),
                            });
                            await writeAuditLog('Sensors', 'Update Status', `${s.sensorId} -> ${e.target.value}`);
                          }, `Updated ${s.sensorId} status.`)
                        }
                        className="px-2 py-1 rounded bg-[#091323] border border-slate-700 text-white"
                      >
                        <option value="Active">Active</option>
                        <option value="Standby">Standby</option>
                        <option value="Maintenance">Maintenance</option>
                        <option value="Offline">Offline</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() =>
                          runAction(async () => {
                            await deleteDoc(doc(db, 'sensors', s.id));
                            await writeAuditLog('Sensors', 'Remove Sensor', s.sensorId);
                          }, `Removed ${s.sensorId}.`)
                        }
                        className="text-red-400 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB C: THRESHOLDS */}
      {tab === 'thresholds' && (
        <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Threshold Management ({thrSize.toUpperCase()})
              </h2>
              <p className="text-xs text-slate-400">
                Edit sensor threshold ranges separately for Small, Medium, and Large industry conveyor setups.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(['small', 'medium', 'large'] as ConveyorSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setThrSize(sz)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold uppercase cursor-pointer border ${
                    thrSize === sz
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-[#091323] border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {sz}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setThrDraft(DEFAULT_SIZE_THRESHOLDS[thrSize])}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            {(['vibration', 'frequency', 'amplitude', 'temperature'] as const).map((key) => (
              <div key={key} className="bg-[#091323] border border-slate-800 rounded-lg p-4 space-y-3">
                <p className="font-semibold text-white capitalize">
                  {key} ({key === 'frequency' ? 'Hz' : key === 'temperature' ? '°C' : 'g'})
                </p>
                <div className="grid grid-cols-3 gap-3">
                  <label className="space-y-1">
                    <span className="text-sky-400">Early Min</span>
                    <input
                      type="number"
                      step="0.05"
                      value={thrDraft[key].earlyMin}
                      onChange={(e) =>
                        setThrDraft({
                          ...thrDraft,
                          [key]: { ...thrDraft[key], earlyMin: Number(e.target.value) },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#060d18] border border-slate-700 text-white font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-orange-400">Severe Min</span>
                    <input
                      type="number"
                      step="0.05"
                      value={thrDraft[key].severeMin}
                      onChange={(e) =>
                        setThrDraft({
                          ...thrDraft,
                          [key]: { ...thrDraft[key], severeMin: Number(e.target.value) },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#060d18] border border-slate-700 text-white font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-red-400">Critical Min</span>
                    <input
                      type="number"
                      step="0.05"
                      value={thrDraft[key].criticalMin}
                      onChange={(e) =>
                        setThrDraft({
                          ...thrDraft,
                          [key]: { ...thrDraft[key], criticalMin: Number(e.target.value) },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#060d18] border border-slate-700 text-white font-mono"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#091323] border border-slate-800 rounded-lg p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-emerald-400">Strain Baseline (kN)</span>
              <input
                type="number"
                value={thrDraft.strainBaselineKn}
                onChange={(e) => setThrDraft({ ...thrDraft, strainBaselineKn: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded bg-[#060d18] border border-slate-700 text-white font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-sky-400">Early Dev (%)</span>
              <input
                type="number"
                value={thrDraft.strainEarlyPct}
                onChange={(e) => setThrDraft({ ...thrDraft, strainEarlyPct: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded bg-[#060d18] border border-slate-700 text-white font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-orange-400">Severe Dev (%)</span>
              <input
                type="number"
                value={thrDraft.strainSeverePct}
                onChange={(e) => setThrDraft({ ...thrDraft, strainSeverePct: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded bg-[#060d18] border border-slate-700 text-white font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-red-400">Critical Dev (%)</span>
              <input
                type="number"
                value={thrDraft.strainCriticalPct}
                onChange={(e) => setThrDraft({ ...thrDraft, strainCriticalPct: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded bg-[#060d18] border border-slate-700 text-white font-mono"
              />
            </label>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              runAction(async () => {
                await setDoc(doc(db, 'thresholds', thrSize), {
                  ...thrDraft,
                  updatedAt: serverTimestamp(),
                });
                if (thrSize === 'medium') {
                  await setDoc(doc(db, 'thresholds', 'main'), {
                    ...thrDraft,
                    updatedAt: serverTimestamp(),
                  });
                }
                await writeAuditLog(
                  'Thresholds',
                  `Save ${thrSize.toUpperCase()} Thresholds`,
                  `Vib ${thrDraft.vibration.earlyMin}/${thrDraft.vibration.severeMin}/${thrDraft.vibration.criticalMin}g; Temp ${thrDraft.temperature.earlyMin}/${thrDraft.temperature.severeMin}/${thrDraft.temperature.criticalMin}C; Strain base ${thrDraft.strainBaselineKn}kN.`
                );
              }, `Saved ${thrSize.toUpperCase()} conveyor thresholds and published immediately.`)
            }
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm cursor-pointer"
          >
            <Save className="w-4 h-4" /> Save {thrSize.toUpperCase()} Ranges
          </button>
        </div>
      )}

      {/* TAB D: CONVEYORS */}
      {tab === 'conveyors' && (
        <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-800 pb-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">Conveyor Management</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Quick-generate numbered conveyors per tier (e.g. 7 Medium conveyors creates CV-M01 through CV-M07 with separate joint statuses).
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-2 bg-[#091323] border border-orange-500/30 rounded-xl p-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400 block">Tier</span>
                <select
                  value={quickConvTier}
                  onChange={(e) => {
                    const sz = e.target.value as ConveyorSize;
                    setQuickConvTier(sz);
                    setQuickConvLength(sz === 'large' ? 1200 : sz === 'medium' ? 240 : 45);
                  }}
                  className="px-2.5 py-1.5 rounded bg-[#060d18] border border-slate-700 text-white"
                >
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 block">Conveyor Count</span>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={quickConvCount}
                  onChange={(e) => setQuickConvCount(Math.max(1, Math.min(15, Number(e.target.value) || 1)))}
                  className="w-20 px-2.5 py-1.5 rounded bg-[#060d18] border border-slate-700 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 block">Default Length (m)</span>
                <input
                  type="number"
                  min={10}
                  value={quickConvLength}
                  onChange={(e) => setQuickConvLength(Math.max(10, Number(e.target.value) || 100))}
                  className="w-24 px-2.5 py-1.5 rounded bg-[#060d18] border border-slate-700 text-white font-mono"
                />
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(async () => {
                    const batch = writeBatch(db);
                    conveyors
                      .filter((c) => c.size === quickConvTier)
                      .forEach((c) => batch.delete(doc(db, 'conveyors', c.id)));

                    const tierChar = quickConvTier === 'large' ? 'L' : quickConvTier === 'medium' ? 'M' : 'S';
                    const defaultSpeed = quickConvTier === 'large' ? 5.2 : quickConvTier === 'medium' ? 3.6 : 2.2;
                    const defaultWidth = quickConvTier === 'large' ? 1600 : quickConvTier === 'medium' ? 1200 : 800;

                    for (let i = 1; i <= quickConvCount; i++) {
                      const numStr = String(i).padStart(2, '0');
                      const id = sanitizeId(`conv-${quickConvTier}-${numStr}`);
                      batch.set(doc(db, 'conveyors', id), {
                        name: `CV-${tierChar}${numStr} Line ${i}`,
                        size: quickConvTier,
                        lengthMeters: quickConvLength + (i - 1) * (quickConvTier === 'large' ? 80 : quickConvTier === 'medium' ? 20 : 5),
                        beltWidthMm: defaultWidth,
                        beltSpeedMps: defaultSpeed,
                        material: quickConvTier === 'large' ? 'Run-of-Mine Ore / Coal' : quickConvTier === 'medium' ? 'Clinker / Ore Fines' : 'Crushed Aggregate',
                        spliceCount: quickConvTier === 'large' ? 3 : quickConvTier === 'medium' ? 2 : 1,
                        location: `${quickConvTier.toUpperCase()} Sector Bay ${i}`,
                        description: `Numbered ${quickConvTier} conveyor line CV-${tierChar}${numStr} with dedicated joint JNT-${tierChar}${numStr}.`,
                        updatedAt: serverTimestamp(),
                      });
                    }
                    await batch.commit();
                    await writeAuditLog(
                      'Conveyors',
                      'Set Tier Conveyor Count',
                      `Generated ${quickConvCount} numbered conveyors for ${quickConvTier.toUpperCase()} tier.`
                    );
                  }, `Created ${quickConvCount} numbered conveyors (CV-${quickConvTier === 'large' ? 'L' : quickConvTier === 'medium' ? 'M' : 'S'}01..${String(quickConvCount).padStart(2, '0')}).`)
                }
                className="px-3.5 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-slate-950 font-bold cursor-pointer"
              >
                Generate Lines
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <input
              placeholder="Conveyor name"
              value={newConv.name}
              onChange={(e) => setNewConv({ ...newConv, name: e.target.value })}
              className="lg:col-span-2 px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
            />
            <select
              value={newConv.size}
              onChange={(e) => setNewConv({ ...newConv, size: e.target.value as ConveyorSize })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
            >
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
            </select>
            <input
              type="number"
              placeholder="Length (m)"
              value={newConv.lengthMeters}
              onChange={(e) => setNewConv({ ...newConv, lengthMeters: Number(e.target.value) })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
            />
            <input
              type="number"
              step="0.1"
              placeholder="Speed (m/s)"
              value={newConv.beltSpeedMps}
              onChange={(e) => setNewConv({ ...newConv, beltSpeedMps: Number(e.target.value) })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
            />
            <button
              type="button"
              disabled={busy || !newConv.name}
              onClick={() =>
                runAction(async () => {
                  const id = sanitizeId(`conv-${Date.now()}`);
                  await setDoc(doc(db, 'conveyors', id), {
                    ...newConv,
                    updatedAt: serverTimestamp(),
                  });
                  await writeAuditLog('Conveyors', 'Add Conveyor', `${newConv.name} (${newConv.size})`);
                  setNewConv({ ...newConv, name: '' });
                }, 'Conveyor added.')
              }
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add
            </button>
          </div>

          <div className="divide-y divide-slate-800 text-xs">
            {conveyors.map((c) => (
              <div key={c.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-white">{c.name}</p>
                  <p className="font-mono text-slate-400">
                    {c.size.toUpperCase()} · {c.beltSpeedMps} m/s · {c.material}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-slate-400">
                    <span>Length (m):</span>
                    <input
                      type="number"
                      defaultValue={c.lengthMeters}
                      min={1}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (!val || val === c.lengthMeters) return;
                        runAction(async () => {
                          await setDoc(doc(db, 'conveyors', c.id), {
                            name: c.name,
                            size: c.size,
                            lengthMeters: val,
                            beltWidthMm: c.beltWidthMm,
                            beltSpeedMps: c.beltSpeedMps,
                            material: c.material,
                            spliceCount: c.spliceCount,
                            location: c.location,
                            description: c.description,
                            updatedAt: serverTimestamp(),
                          });
                          await writeAuditLog('Conveyors', 'Update Length', `${c.name} -> ${val} m`);
                        }, `Updated ${c.name} length to ${val} m.`);
                      }}
                      className="w-20 px-2 py-1 rounded bg-[#091323] border border-slate-700 text-white font-mono"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      runAction(async () => {
                        await deleteDoc(doc(db, 'conveyors', c.id));
                        await writeAuditLog('Conveyors', 'Delete Conveyor', c.name);
                      }, 'Conveyor deleted.')
                    }
                    className="text-red-400 hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB E: TEAM MANAGEMENT */}
      {tab === 'team' && (
        <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-6 space-y-6">
          <h2 className="font-display text-2xl font-bold text-white">Team Management & Photos</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <input
              placeholder="Name"
              value={newMember.name}
              onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
            />
            <input
              placeholder="Role"
              value={newMember.role}
              onChange={(e) => setNewMember({ ...newMember, role: e.target.value })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
            />
            <input
              placeholder="Description"
              value={newMember.description}
              onChange={(e) => setNewMember({ ...newMember, description: e.target.value })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
            />
            <button
              type="button"
              disabled={busy || !newMember.name}
              onClick={() =>
                runAction(async () => {
                  const id = sanitizeId(`tm-${newMember.name}-${Date.now()}`);
                  await setDoc(doc(db, 'teamMembers', id), {
                    ...newMember,
                    updatedAt: serverTimestamp(),
                  });
                  await writeAuditLog('Team', 'Add Member', newMember.name);
                  setNewMember({ ...newMember, name: '', description: '' });
                }, 'Team member added.')
              }
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Member
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {teamMembers.map((m) => (
              <div key={m.id} className="bg-[#091323] border border-slate-800 rounded-lg p-4 flex items-center justify-between gap-4 text-xs">
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold text-white text-sm">{m.name}</p>
                  <p className="text-orange-300">{m.role}</p>
                  <label className="inline-flex items-center gap-1.5 text-sky-400 hover:text-sky-300 cursor-pointer pt-1">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{m.photoUrl ? 'Replace Photo' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        runAction(async () => {
                          const photoUrl = await uploadImageToStorage(f, 'team-photos');
                          await setDoc(doc(db, 'teamMembers', m.id), {
                            name: m.name,
                            role: m.role,
                            description: m.description,
                            order: m.order,
                            photoUrl,
                            updatedAt: serverTimestamp(),
                          });
                          await writeAuditLog('Team', 'Upload Photo', `Updated photo for ${m.name}`);
                        }, `Photo uploaded for ${m.name}.`);
                      }}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    runAction(async () => {
                      await deleteDoc(doc(db, 'teamMembers', m.id));
                      await writeAuditLog('Team', 'Remove Member', m.name);
                    }, `Removed ${m.name}.`)
                  }
                  className="text-red-400 hover:text-red-300 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB F: INDUSTRY MAP LOCATIONS */}
      {tab === 'map' && (
        <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-6 space-y-6">
          <h2 className="font-display text-2xl font-bold text-white">Industry Map Locations</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <input
              placeholder="Company"
              value={newLoc.company}
              onChange={(e) => setNewLoc({ ...newLoc, company: e.target.value })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
            />
            <input
              placeholder="Facility name"
              value={newLoc.facility}
              onChange={(e) => setNewLoc({ ...newLoc, facility: e.target.value })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
            />
            <input
              placeholder="Country"
              value={newLoc.country}
              onChange={(e) => setNewLoc({ ...newLoc, country: e.target.value })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
            />
            <select
              value={newLoc.category}
              onChange={(e) => setNewLoc({ ...newLoc, category: e.target.value as IndustryLocation['category'] })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
            >
              <option value="Mining">Mining</option>
              <option value="Steel manufacturing">Steel manufacturing</option>
              <option value="Cement">Cement</option>
              <option value="Power plants">Power plants</option>
              <option value="Ports">Ports</option>
              <option value="Material handling">Material handling</option>
            </select>
            <input
              type="number"
              step="0.0001"
              placeholder="Latitude"
              value={newLoc.lat}
              onChange={(e) => setNewLoc({ ...newLoc, lat: Number(e.target.value) })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
            />
            <input
              type="number"
              step="0.0001"
              placeholder="Longitude"
              value={newLoc.lng}
              onChange={(e) => setNewLoc({ ...newLoc, lng: Number(e.target.value) })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
            />
            <input
              placeholder="Conveyor application"
              value={newLoc.conveyorApplication}
              onChange={(e) => setNewLoc({ ...newLoc, conveyorApplication: e.target.value })}
              className="px-3 py-2 rounded-lg bg-[#091323] border border-slate-700 text-white"
            />
            <button
              type="button"
              disabled={busy || !newLoc.company || !newLoc.facility}
              onClick={() =>
                runAction(async () => {
                  const id = sanitizeId(`loc-${newLoc.company}-${Date.now()}`);
                  await setDoc(doc(db, 'industryLocations', id), {
                    ...newLoc,
                    updatedAt: serverTimestamp(),
                  });
                  await writeAuditLog('Industry Map', 'Add Location', `${newLoc.company} - ${newLoc.facility}`);
                  setNewLoc({ ...newLoc, company: '', facility: '', conveyorApplication: '' });
                }, 'Map location added.')
              }
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Site
            </button>
          </div>

          <div className="divide-y divide-slate-800 text-xs max-h-80 overflow-y-auto">
            {industryLocations.map((l) => (
              <div key={l.id} className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <span className="font-semibold text-white">{l.company}</span> — {l.facility} ({l.country}) ·{' '}
                  <span className="text-orange-300">{l.verificationStatus}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    runAction(async () => {
                      await deleteDoc(doc(db, 'industryLocations', l.id));
                      await writeAuditLog('Industry Map', 'Delete Location', `${l.company} - ${l.facility}`);
                    }, 'Location deleted.')
                  }
                  className="text-red-400 hover:text-red-300 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB G: AUDIT LOG */}
      {tab === 'audit' && (
        <div className="bg-[#0f1e35] border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800">
            <h2 className="font-display text-2xl font-bold text-white">Administrator Audit Log</h2>
            <p className="text-xs text-slate-400">Immutable history of configuration and threshold changes</p>
          </div>
          {auditLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No audit entries logged yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#091323] text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4">Timestamp</th>
                    <th className="py-2.5 px-4">Actor</th>
                    <th className="py-2.5 px-4">Section</th>
                    <th className="py-2.5 px-4">Action</th>
                    <th className="py-2.5 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-200">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 px-4 font-mono text-slate-400 whitespace-nowrap">{log.createdAtLabel}</td>
                      <td className="py-2.5 px-4 font-mono text-sky-300">{log.actorEmail}</td>
                      <td className="py-2.5 px-4">{log.section}</td>
                      <td className="py-2.5 px-4 font-semibold text-white">{log.action}</td>
                      <td className="py-2.5 px-4 text-slate-300">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {/* TAB: MANAGEMENT REPORTS (VIEW ONLY — Workers submit on Management page) */}
      {tab === 'management' && (
        <div className="bg-[#0f1e35] border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2 tracking-wide">
                <FileText className="w-5 h-5 text-sky-400" />
                INCOMING MAINTENANCE REPORTS ({mergedReports.length})
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                View-only inbox for maintenance reports submitted by plant workers.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded border border-slate-700 bg-[#091323] text-slate-300 font-semibold">
                View Access Only
              </span>
              {pendingReportCount > 0 && (
                <span className="px-2.5 py-1 rounded border border-orange-500/40 bg-orange-500/15 font-mono font-semibold text-orange-300">
                  {pendingReportCount} pending
                </span>
              )}
            </div>
          </div>

          {mergedReports.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No maintenance reports received yet. Reports submitted by workers on the Management page appear here automatically.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#091323] text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Conveyor No</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Issue Title</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Date &amp; Time</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-200">
                  {mergedReports.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-800/35">
                      <td className="py-3 px-4 font-mono font-semibold text-white whitespace-nowrap">{r.conveyorId}</td>
                      <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{r.department}</td>
                      <td className="py-3 px-4 font-medium text-white min-w-[160px]">{r.issueTitle}</td>
                      <td className="py-3 px-4 text-slate-300 max-w-sm leading-relaxed">{r.description}</td>
                      <td className="py-3 px-4 font-mono text-slate-400 whitespace-nowrap">{r.reportDateTime}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 rounded border text-[11px] font-semibold ${
                            STATUS_BADGE_CLASS[r.status] || STATUS_BADGE_CLASS.Pending
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => exportManagementReportPDF(r)}
                          className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 cursor-pointer font-semibold"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: JOINT CONDITION ARCHIVE (CALENDAR DATE-RANGE ANALYSIS) */}
      {tab === 'history' && rangeAnalysis && selectedHistConveyor && (
        <div className="space-y-6">
          <div className="bg-[#0f1e35] border border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2 tracking-wide">
                  <Calendar className="w-5 h-5 text-sky-400" />
                  JOINT CONDITION ARCHIVE
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Inspect archived daily splice condition trends by industry tier (Small, Medium, Large), conveyor line, and calendar date range.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    exportConditionArchiveCSV(
                      rangeAnalysis,
                      selectedHistConveyor.name,
                      selectedHistConveyor.size,
                      selectedHistConveyor.lengthMeters,
                      histFrom,
                      histTo
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportConditionArchivePDF(
                      rangeAnalysis,
                      selectedHistConveyor.name,
                      selectedHistConveyor.size,
                      selectedHistConveyor.lengthMeters,
                      histFrom,
                      histTo
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/40 text-orange-300 text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export PDF
                </button>
                <a
                  href={GOOGLE_CALENDAR_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Google Calendar
                </a>
              </div>
            </div>

            {/* Tier Selector + Conveyor Line + Date Range */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="space-y-1.5">
                <span className="text-slate-300 font-semibold block">Industry Tier</span>
                <div className="grid grid-cols-4 gap-1 bg-[#091323] border border-slate-700 rounded-lg p-1">
                  {(['all', 'small', 'medium', 'large'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setHistTier(tier)}
                      className={`py-1.5 rounded text-[11px] font-semibold uppercase transition-colors cursor-pointer ${
                        histTier === tier
                          ? 'bg-sky-500 text-slate-950'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      {tier === 'all' ? 'All' : tier}
                    </button>
                  ))}
                </div>
              </div>

              <label className="space-y-1.5">
                <span className="text-slate-300 font-semibold block">Conveyor Line</span>
                <select
                  value={selectedHistConveyor.id}
                  onChange={(e) => setHistConveyorId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#091323] border border-slate-700 text-white"
                >
                  {filteredArchiveConveyors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.size.toUpperCase()} · {c.lengthMeters} m)
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="text-slate-300 font-semibold block">From Date</span>
                <input
                  type="date"
                  value={histFrom}
                  onChange={(e) => setHistFrom(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-slate-300 font-semibold block">To Date</span>
                <input
                  type="date"
                  value={histTo}
                  onChange={(e) => setHistTo(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
                />
              </label>
            </div>

            {/* Working Quick Presets Bar */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400 font-semibold mr-1">Quick Presets:</span>
              {archivePresets.map((preset) => {
                const active = histFrom === preset.from && histTo === preset.to;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setHistFrom(preset.from);
                      setHistTo(preset.to);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg border font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500 border-sky-400 text-slate-950'
                        : 'bg-[#091323] border-slate-700 text-slate-200 hover:border-sky-400 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
              <span className="ml-auto font-mono text-[11px] text-slate-400">
                Active: {selectedHistConveyor.size.toUpperCase()} · {selectedHistConveyor.name} ({histFrom} → {histTo})
              </span>
            </div>

            {/* 12-Month Individual Selector */}
            <div className="rounded-lg border border-slate-800 bg-[#091323] p-3.5 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-300 font-semibold">
                  12-Month View — Pick Individual Month ({histYear})
                </span>
                <select
                  value={histYear}
                  onChange={(e) => {
                    const y = Number(e.target.value) || 2026;
                    setHistYear(y);
                    if (activeMonthIndex >= 0) {
                      const m = MONTH_OPTIONS[activeMonthIndex];
                      const mm = String(m.num + 1).padStart(2, '0');
                      const isLeap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
                      const lastDay = m.num === 1 && isLeap ? 29 : m.days;
                      setHistFrom(`${y}-${mm}-01`);
                      setHistTo(`${y}-${mm}-${String(lastDay).padStart(2, '0')}`);
                    } else if (histFrom.endsWith('-01-01') && histTo.endsWith('-12-31')) {
                      setHistFrom(`${y}-01-01`);
                      setHistTo(`${y}-12-31`);
                    }
                  }}
                  className="px-2.5 py-1 rounded bg-[#060d18] border border-slate-700 text-white font-mono text-xs"
                >
                  <option value={2025}>2025</option>
                  <option value={2026}>2026</option>
                  <option value={2027}>2027</option>
                </select>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5">
                {MONTH_OPTIONS.map((m) => {
                  const mm = String(m.num + 1).padStart(2, '0');
                  const isLeap = (histYear % 4 === 0 && histYear % 100 !== 0) || histYear % 400 === 0;
                  const lastDay = m.num === 1 && isLeap ? 29 : m.days;
                  const active = activeMonthIndex === m.num;
                  return (
                    <button
                      key={m.num}
                      type="button"
                      title={`${m.full} ${histYear}`}
                      onClick={() => {
                        setHistFrom(`${histYear}-${mm}-01`);
                        setHistTo(`${histYear}-${mm}-${String(lastDay).padStart(2, '0')}`);
                      }}
                      className={`py-1.5 rounded-md border font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-orange-500 border-orange-400 text-slate-950'
                          : 'bg-[#060d18] border-slate-800 text-slate-300 hover:border-sky-400 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 px-4 py-2.5 text-xs text-orange-200">
              Illustrative past condition dataset generated deterministically for date-range trend analysis (not measured sensor archive).
            </div>

            {/* Summary KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              <div className="rounded-lg border border-slate-800 bg-[#091323] p-3">
                <p className="text-[11px] text-slate-400">Total Days</p>
                <p className="font-mono text-xl font-bold text-white mt-0.5">{rangeAnalysis.totalDays}</p>
              </div>
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                <p className="text-[11px] text-emerald-300">Normal</p>
                <p className="font-mono text-xl font-bold text-emerald-400 mt-0.5">{rangeAnalysis.normalDays}</p>
              </div>
              <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3">
                <p className="text-[11px] text-sky-300">Early</p>
                <p className="font-mono text-xl font-bold text-sky-400 mt-0.5">{rangeAnalysis.earlyDays}</p>
              </div>
              <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 p-3">
                <p className="text-[11px] text-orange-300">Severe</p>
                <p className="font-mono text-xl font-bold text-orange-400 mt-0.5">{rangeAnalysis.severeDays}</p>
              </div>
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3">
                <p className="text-[11px] text-red-300">Critical</p>
                <p className="font-mono text-xl font-bold text-red-400 mt-0.5">{rangeAnalysis.criticalDays}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#091323] p-3">
                <p className="text-[11px] text-slate-400">Peak Vib (g)</p>
                <p className="font-mono text-xl font-bold text-sky-300 mt-0.5">{rangeAnalysis.peakVibrationG.toFixed(2)}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#091323] p-3">
                <p className="text-[11px] text-slate-400">Peak Temp (°C)</p>
                <p className="font-mono text-xl font-bold text-orange-300 mt-0.5">{rangeAnalysis.peakTempC.toFixed(1)}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#091323] p-3">
                <p className="text-[11px] text-slate-400">Peak Load (%)</p>
                <p className="font-mono text-xl font-bold text-white mt-0.5">{rangeAnalysis.peakLoadPct}%</p>
              </div>
            </div>

            {/* Trend Chart */}
            <div className="rounded-xl border border-slate-800 bg-[#091323] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">
                  Daily Joint Wear, Temperature &amp; Vibration Progression — {selectedHistConveyor.name}
                </h3>
                <span className="text-[11px] font-mono text-slate-400">
                  End Condition:{' '}
                  <strong className={CONDITION_META[rangeAnalysis.endCondition].text}>
                    {rangeAnalysis.endCondition}
                  </strong>
                </span>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={rangeAnalysis.records} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="histWearGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="histTempGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f97316" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#f97316" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="dateLabel"
                      tick={{ fill: '#94a3b8', fontSize: 10 }}
                      minTickGap={26}
                    />
                    <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#071120',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#f1f5f9',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="wearIndexPct"
                      name="Joint Wear (%)"
                      stroke="#0ea5e9"
                      strokeWidth={2}
                      fill="url(#histWearGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="temperature"
                      name="Temp (°C)"
                      stroke="#f97316"
                      strokeWidth={2}
                      fill="url(#histTempGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Daily Condition Records Table */}
          <div className="bg-[#0f1e35] border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xl font-bold text-white">
                Daily Joint Condition Records ({rangeAnalysis.records.length} days)
              </h3>
              <span className="text-xs font-mono text-slate-400">
                {histFrom} → {histTo}
              </span>
            </div>
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full text-xs text-left">
                <thead className="sticky top-0 bg-[#091323] text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Conveyor No</th>
                    <th className="py-2.5 px-4">Joint ID</th>
                    <th className="py-2.5 px-4">Stage</th>
                    <th className="py-2.5 px-4">Wear %</th>
                    <th className="py-2.5 px-4">Vib RMS (g)</th>
                    <th className="py-2.5 px-4">Freq (Hz)</th>
                    <th className="py-2.5 px-4">Temp (°C)</th>
                    <th className="py-2.5 px-4">Load %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-slate-200 font-mono">
                  {rangeAnalysis.records.map((rec) => (
                    <tr key={rec.dateIso} className="hover:bg-slate-800/35">
                      <td className="py-2 px-4 whitespace-nowrap text-slate-300">{rec.dateLabel}</td>
                      <td className="py-2 px-4 text-white">{rec.conveyorName}</td>
                      <td className="py-2 px-4 text-sky-300">{rec.jointId}</td>
                      <td className={`py-2 px-4 font-bold ${CONDITION_META[rec.condition].text}`}>
                        {rec.condition}
                      </td>
                      <td className="py-2 px-4">{rec.wearIndexPct}%</td>
                      <td className="py-2 px-4">{rec.vibrationRms.toFixed(2)}</td>
                      <td className="py-2 px-4">{rec.frequency.toFixed(1)}</td>
                      <td className="py-2 px-4">{rec.temperature.toFixed(1)}</td>
                      <td className="py-2 px-4">{rec.strainPctRated}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB H: ACCESS CONTROL (STRICTLY PRIMARY SUPER-ADMIN ONLY) */}
      {tab === 'access' && isPrimaryAdmin && (
        <div className="bg-[#0f1e35] border border-orange-500/35 rounded-xl p-6 space-y-6">
          <div className="space-y-1 border-b border-slate-800 pb-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-orange-400">
              <Users className="w-4 h-4" />
              Primary Owner Access Delegation
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              Authorized Editor Emails
            </h2>
            <p className="text-xs text-slate-300 max-w-2xl">
              Only the primary account (<span className="font-mono text-sky-300">{BOOTSTRAP_ADMIN_EMAIL}</span>) can grant or revoke editor access for additional Google email accounts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <input
              type="email"
              placeholder="Authorized email (e.g. colleague@gmail.com)"
              value={newAdminEmail}
              onChange={(e) => setNewAdminEmail(e.target.value)}
              className="md:col-span-2 px-3 py-2.5 rounded-lg bg-[#091323] border border-slate-700 text-white font-mono"
            />
            <input
              type="text"
              placeholder="Role / note (optional)"
              value={newAdminNote}
              onChange={(e) => setNewAdminNote(e.target.value)}
              className="px-3 py-2.5 rounded-lg bg-[#091323] border border-slate-700 text-white"
            />
            <button
              type="button"
              disabled={busy || !newAdminEmail.trim().includes('@')}
              onClick={() =>
                runAction(async () => {
                  const normalized = newAdminEmail.trim().toLowerCase();
                  await setDoc(doc(db, 'adminEmails', normalized), {
                    email: normalized,
                    note: newAdminNote.trim().slice(0, 160),
                    addedBy: auth.currentUser?.email || BOOTSTRAP_ADMIN_EMAIL,
                    createdAt: serverTimestamp(),
                  });
                  await writeAuditLog('Access Control', 'Grant Editor Access', `Authorized ${normalized}`);
                  setDelegatedEmails((prev) => [
                    ...prev.filter((x) => x.email !== normalized),
                    { email: normalized, note: newAdminNote.trim(), addedBy: BOOTSTRAP_ADMIN_EMAIL },
                  ]);
                  setNewAdminEmail('');
                  setNewAdminNote('');
                }, `Granted editor access to ${newAdminEmail.trim().toLowerCase()}.`)
              }
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-40 text-slate-950 font-bold cursor-pointer"
            >
              <UserPlus className="w-4 h-4" /> Grant Access
            </button>
          </div>

          <div className="divide-y divide-slate-800 text-xs">
            <div className="py-3 flex items-center justify-between gap-4">
              <div>
                <p className="font-mono font-semibold text-sky-300">{BOOTSTRAP_ADMIN_EMAIL}</p>
                <p className="text-slate-400">Primary Super-Admin (cannot be revoked)</p>
              </div>
              <span className="font-mono text-[11px] text-emerald-400 font-semibold">OWNER</span>
            </div>

            {delegatedEmails.map((entry) => (
              <div key={entry.email} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="font-mono font-semibold text-white">{entry.email}</p>
                  <p className="text-slate-400">
                    {entry.note || 'Delegated editor'} · Added by {entry.addedBy || BOOTSTRAP_ADMIN_EMAIL}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    runAction(async () => {
                      await deleteDoc(doc(db, 'adminEmails', entry.email));
                      await writeAuditLog('Access Control', 'Revoke Editor Access', `Removed ${entry.email}`);
                      setDelegatedEmails((prev) => prev.filter((x) => x.email !== entry.email));
                    }, `Revoked editor access for ${entry.email}.`)
                  }
                  className="inline-flex items-center gap-1 text-red-400 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" /> Revoke
                </button>
              </div>
            ))}

            {delegatedEmails.length === 0 && (
              <div className="py-5 text-center text-slate-400">
                No additional editor emails authorized yet.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
