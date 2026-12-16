import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../api";

type Report = {
  id: string;
  reportingYear: number;
  department: string;
  cohortSize: number;
  placedCount: number;
  placementRate: number | null;
  averagePackageLpa: number | null;
  highestPackageLpa: number | null;
};

type FormState = {
  reportingYear: string;
  department: string;
  cohortSize: string;
  placedCount: string;
  averagePackageLpa: string;
  highestPackageLpa: string;
};

const currentYear = new Date().getFullYear();
const emptyForm: FormState = {
  reportingYear: String(currentYear),
  department: "",
  cohortSize: "0",
  placedCount: "0",
  averagePackageLpa: "",
  highestPackageLpa: "",
};

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function packageText(value: number | null): string {
  return value === null
    ? "Not reported"
    : `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value)} LPA`;
}

export default function InstitutionPlacements() {
  const [reports, setReports] = useState<Report[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadReports = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{ reports: Report[] }>(
        "/institution-placements",
      );
      setReports(result.reports);
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not load placement reports."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  function resetForm() {
    setEditingId("");
    setForm(emptyForm);
  }

  function editReport(report: Report) {
    setEditingId(report.id);
    setForm({
      reportingYear: String(report.reportingYear),
      department: report.department,
      cohortSize: String(report.cohortSize),
      placedCount: String(report.placedCount),
      averagePackageLpa:
        report.averagePackageLpa === null ? "" : String(report.averagePackageLpa),
      highestPackageLpa:
        report.highestPackageLpa === null ? "" : String(report.highestPackageLpa),
    });
  }

  async function saveReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        editingId
          ? `/institution-placements/${encodeURIComponent(editingId)}`
          : "/institution-placements",
        {
          method: editingId ? "PUT" : "POST",
          body: JSON.stringify({
            reportingYear: Number(form.reportingYear),
            department: form.department,
            cohortSize: Number(form.cohortSize),
            placedCount: Number(form.placedCount),
            averagePackageLpa:
              form.averagePackageLpa === "" ? null : Number(form.averagePackageLpa),
            highestPackageLpa:
              form.highestPackageLpa === "" ? null : Number(form.highestPackageLpa),
          }),
        },
      );
      setNotice(editingId ? "Placement report updated." : "Placement report saved.");
      resetForm();
      await loadReports();
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not save the placement report."));
    } finally {
      setSaving(false);
    }
  }

  async function deleteReport(report: Report) {
    if (!window.confirm(`Delete the ${report.reportingYear} report for ${report.department}?`)) {
      return;
    }
    setBusyId(report.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/institution-placements/${encodeURIComponent(report.id)}`,
        { method: "DELETE" },
      );
      if (editingId === report.id) resetForm();
      setNotice("Placement report deleted.");
      await loadReports();
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not delete the placement report."));
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-xl font-bold text-[#2DD4BF]">Campus Placement Reports</h2>
        <p className="mt-1 text-sm text-gray-400">
          Maintain private aggregate reports. Candidate names and identifiers are not part of this view.
        </p>
      </header>

      {(error || notice) && (
        <p role={error ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm ${error ? "border-red-500/30 bg-red-500/10 text-red-300" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"}`}>
          {error || notice}
        </p>
      )}

      <form onSubmit={(event) => void saveReport(event)} className="grid gap-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5 md:grid-cols-2">
        <h3 className="font-semibold text-white md:col-span-2">{editingId ? "Edit placement report" : "Add placement report"}</h3>
        {[
          ["reportingYear", "Reporting year", "number", "2000"],
          ["department", "Department", "text", ""],
          ["cohortSize", "Cohort size", "number", "0"],
          ["placedCount", "Candidates placed", "number", "0"],
          ["averagePackageLpa", "Average package (LPA, optional)", "number", ""],
          ["highestPackageLpa", "Highest package (LPA, optional)", "number", ""],
        ].map(([key, label, type, placeholder]) => (
          <label key={key} className="text-xs text-gray-400">
            {label}
            <input
              required={!key.startsWith("average") && !key.startsWith("highest")}
              type={type}
              min={type === "number" ? (key === "reportingYear" ? 2000 : 0.01) : undefined}
              max={type === "number" ? (key === "reportingYear" ? 2100 : 10000000) : undefined}
              step={key.endsWith("PackageLpa") ? "0.01" : "1"}
              value={form[key as keyof FormState]}
              onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
              placeholder={placeholder || undefined}
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
            />
          </label>
        ))}
        <div className="flex gap-2 md:col-span-2">
          <button disabled={saving} className="rounded-xl bg-[#2DD4BF] px-4 py-2.5 text-sm font-bold text-gray-950 disabled:opacity-50">
            {saving ? "Saving..." : editingId ? "Save changes" : "Save report"}
          </button>
          {editingId && <button type="button" onClick={resetForm} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-gray-300">Cancel</button>}
        </div>
      </form>

      {loading ? (
        <p className="text-sm text-gray-400">Loading placement reports...</p>
      ) : reports.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/10 bg-[#161B27] p-6 text-sm text-gray-400">No placement reports have been saved yet.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {reports.map((report) => (
            <article key={report.id} className="space-y-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
              <div className="flex items-start justify-between">
                <div><h3 className="font-semibold text-white">{report.department}</h3><p className="mt-1 text-xs text-gray-500">Reporting year {report.reportingYear}</p></div>
                <span className="rounded-full border border-teal-400/20 bg-teal-400/10 px-2.5 py-1 text-xs text-teal-200">Aggregate</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-xs text-gray-500">Placed</p><p className="mt-1 text-lg font-bold text-white">{report.placedCount}/{report.cohortSize}</p></div>
                <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-xs text-gray-500">Placement rate</p><p className="mt-1 text-lg font-bold text-teal-200">{report.placementRate === null ? "N/A" : `${report.placementRate}%`}</p></div>
                <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-xs text-gray-500">Average package</p><p className="mt-1 text-sm font-semibold text-white">{packageText(report.averagePackageLpa)}</p></div>
                <div className="rounded-xl bg-white/[0.03] p-3"><p className="text-xs text-gray-500">Highest package</p><p className="mt-1 text-sm font-semibold text-white">{packageText(report.highestPackageLpa)}</p></div>
              </div>
              <div className="flex gap-2 border-t border-white/[0.06] pt-3">
                <button type="button" onClick={() => editReport(report)} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300">Edit</button>
                <button type="button" disabled={busyId === report.id} onClick={() => void deleteReport(report)} className="rounded-lg border border-red-400/20 px-3 py-2 text-xs text-red-200 disabled:opacity-50">{busyId === report.id ? "Deleting..." : "Delete"}</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
