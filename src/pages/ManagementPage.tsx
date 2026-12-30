import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { CheckCircle2, Download, Send } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType, sanitizeId } from '../firebase';
import { useAppData } from '../context/AppDataContext';
import { ManagementReport, ReportStatus } from '../types';
import { formatFullDateTime } from '../data/defaults';
import { exportManagementReportPDF } from '../utils/exportData';

const STATUS_OPTIONS: ReportStatus[] = [
  'Pending',
  'Under Review',
  'Maintenance Scheduled',
  'Resolved',
];

export const ManagementPage: React.FC = () => {
  const { conveyors, isAdmin, user, addLocalReport } = useAppData();

  const [reports, setReports] = useState<ManagementReport[]>([]);
  const [conveyorId, setConveyorId] = useState(conveyors[0]?.name || 'CV-S01');
  const [department, setDepartment] = useState('Conveyor Maintenance');
  const [issueTitle, setIssueTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!conveyors.some((c) => c.name === conveyorId) && conveyors.length > 0) {
      setConveyorId(conveyors[0].name);
    }
  }, [conveyors, conveyorId]);

  const loadReports = async () => {
    if (!isAdmin || !user?.emailVerified) return;
    try {
      const q = query(collection(db, 'managementReports'), limit(60));
      const snap = await getDocs(q);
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
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'managementReports');
    }
  };

  useEffect(() => {
    loadReports().catch(() => {});
  }, [isAdmin, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueTitle.trim() || !description.trim() || !department.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    setErrorMsg(null);

    const id = sanitizeId(`rpt-${Date.now()}`);
    const nowLabel = formatFullDateTime();
    const uid = auth.currentUser?.uid || 'worker';
    const email = (auth.currentUser?.email || 'field-worker').slice(0, 160);

    const newReport: ManagementReport = {
      id,
      conveyorId: conveyorId.slice(0, 80),
      department: department.trim().slice(0, 100),
      issueTitle: issueTitle.trim().slice(0, 160),
      jointCondition: 'EARLY',
      detectedFault: issueTitle.trim().slice(0, 200),
      severity: 'Moderate',
      readingsSummary: 'Submitted via Maintenance Report Portal',
      reportDateTime: nowLabel.slice(0, 60),
      description: description.trim().slice(0, 1200),
      recommendedAction: 'Pending maintenance review',
      attachedReportRef: id,
      status: 'Pending',
      submittedByUid: uid,
      submittedByEmail: email,
      dataSource: 'SIMULATED DEMO DATA',
    };

    try {
      await setDoc(doc(db, 'managementReports', id), {
        ...newReport,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addLocalReport(newReport);
      setIssueTitle('');
      setDescription('');
      setFeedback(`Report ${id} sent successfully (${nowLabel}). The maintenance desk has received your issue.`);
      if (isAdmin) {
        await loadReports();
      }
    } catch (err) {
      // Keep local fallback so submission is never silently lost during network/rules hiccups
      addLocalReport(newReport);
      setErrorMsg(
        err instanceof Error
          ? `Saved locally — cloud sync notice: ${err.message}`
          : 'Saved locally — unable to reach cloud server right now.'
      );
      setIssueTitle('');
      setDescription('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: ReportStatus) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'managementReports', id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await loadReports();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `managementReports/${id}`);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="space-y-2 border-b border-slate-800 pb-5">
        <p className="text-xs font-mono text-sky-400">
          FIELD MAINTENANCE REPORTING · {formatFullDateTime()}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-wide">
          MAINTENANCE REPORTS
        </h1>
        <p className="text-sm text-slate-300">
          Submit conveyor belt splice or mechanical observations directly to the plant maintenance desk.
        </p>
      </div>

      {/* Simple 4-field submission form for plant workers */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-800 bg-[#0f1e35] p-6 space-y-5"
      >
        <h2 className="font-display text-2xl font-bold text-white">Submit Maintenance Report</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">Conveyor No</span>
            <select
              value={conveyorId}
              onChange={(e) => setConveyorId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#091323] border border-slate-700 text-slate-100"
            >
              {conveyors.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} ({c.size.toUpperCase()} · {c.lengthMeters} m)
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">Department</span>
            <input
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. Conveyor Maintenance"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#091323] border border-slate-700 text-slate-100"
            />
          </label>

          <label className="sm:col-span-2 space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">Issue Title</span>
            <input
              required
              value={issueTitle}
              onChange={(e) => setIssueTitle(e.target.value)}
              placeholder="Enter short issue title"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#091323] border border-slate-700 text-slate-100"
            />
          </label>

          <label className="sm:col-span-2 space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">Description</span>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the observed conveyor splice condition, location, or required maintenance..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#091323] border border-slate-700 text-slate-100"
            />
          </label>
        </div>

        {feedback && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{feedback}</span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-orange-500/40 bg-orange-500/12 px-4 py-3 text-xs text-orange-200">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !issueTitle.trim() || !description.trim()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm cursor-pointer"
        >
          <Send className="w-4 h-4" />
          {submitting ? 'Submitting...' : 'Submit Report'}
        </button>
      </form>

      {/* Submitted Reports Tracker (Authorized Management Only) */}
      {isAdmin && (
        <section className="rounded-2xl border border-slate-800 bg-[#0f1e35] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800">
            <h2 className="font-display text-2xl font-bold text-white">
              Submitted Reports ({reports.length})
            </h2>
          </div>

          {reports.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No submitted reports yet.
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
                <tbody className="divide-y divide-slate-800/70 text-slate-200">
                  {reports.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-800/35">
                      <td className="py-3 px-4 font-mono text-white whitespace-nowrap">{r.conveyorId}</td>
                      <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{r.department}</td>
                      <td className="py-3 px-4 font-medium text-white min-w-[160px]">{r.issueTitle}</td>
                      <td className="py-3 px-4 text-slate-400 max-w-xs truncate" title={r.description}>
                        {r.description}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-400 whitespace-nowrap">{r.reportDateTime}</td>
                      <td className="py-3 px-4">
                        <select
                          value={r.status}
                          onChange={(e) => handleStatusChange(r.id, e.target.value as ReportStatus)}
                          className="px-2 py-1 rounded bg-[#091323] border border-slate-700 text-slate-100 text-xs"
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => exportManagementReportPDF(r)}
                          className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 cursor-pointer"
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
        </section>
      )}
    </div>
  );
};
