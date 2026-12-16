import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../api";

type PlacementReport = {
  id: string;
  reportingYear: number;
  department: string;
  cohortSize: number;
  placedCount: number;
  placementRate: number | null;
  averagePackageLpa: number | null;
  highestPackageLpa: number | null;
  createdAt: string;
  updatedAt: string;
};

type PlacementForm = {
  reportingYear: string;
  department: string;
  cohortSize: string;
  placedCount: string;
  averagePackageLpa: string;
  highestPackageLpa: string;
};

const currentYear = new Date().getFullYear();
const emptyForm: PlacementForm = {
  reportingYear: String(currentYear),
  department: "",
  cohortSize: "0",
  placedCount: "0",
  averagePackageLpa: "",
  highestPackageLpa: "",
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function formatPackage(value: number | null): string {
  if (value === null) {
    return "Not reported";
  }
  return `₹${new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  }).format(value)} LPA`;
}

export default function AcademicPlacements() {
  const [reports, setReports] = useState<PlacementReport[]>([]);
  const [form, setForm] = useState<PlacementForm>(emptyForm);
  const [editingReportId, setEditingReportId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyReportId, setBusyReportId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadReports = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{ reports: PlacementReport[] }>(
        "/academic-placement-reports",
      );
      setReports(result.reports);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not load placement reports."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  function resetForm() {
    setEditingReportId("");
    setForm(emptyForm);
  }

  function editReport(report: PlacementReport) {
    setEditingReportId(report.id);
    setForm({
      reportingYear: String(report.reportingYear),
      department: report.department,
      cohortSize: String(report.cohortSize),
      placedCount: String(report.placedCount),
      averagePackageLpa:
        report.averagePackageLpa === null
          ? ""
          : String(report.averagePackageLpa),
      highestPackageLpa:
        report.highestPackageLpa === null
          ? ""
          : String(report.highestPackageLpa),
    });
    setError("");
    setNotice("");
  }

  async function saveReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const body = {
      reportingYear: Number(form.reportingYear),
      department: form.department,
      cohortSize: Number(form.cohortSize),
      placedCount: Number(form.placedCount),
      averagePackageLpa:
        form.averagePackageLpa === "" ? null : Number(form.averagePackageLpa),
      highestPackageLpa:
        form.highestPackageLpa === "" ? null : Number(form.highestPackageLpa),
    };

    try {
      await apiRequest(
        editingReportId
          ? `/academic-placement-reports/${encodeURIComponent(editingReportId)}`
          : "/academic-placement-reports",
        {
          method: editingReportId ? "PUT" : "POST",
          body: JSON.stringify(body),
        },
      );
      setNotice(editingReportId ? "Placement report updated." : "Placement report saved.");
      resetForm();
      await loadReports();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not save the placement report."));
    } finally {
      setSaving(false);
    }
  }

  async function deleteReport(report: PlacementReport) {
    if (
      !window.confirm(
        `Delete the ${report.reportingYear} placement report for ${report.department}?`,
      )
    ) {
      return;
    }

    setBusyReportId(report.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/academic-placement-reports/${encodeURIComponent(report.id)}`,
        { method: "DELETE" },
      );
      if (editingReportId === report.id) {
        resetForm();
      }
      setNotice("Placement report deleted.");
      await loadReports();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not delete the placement report."));
    } finally {
      setBusyReportId("");
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-xl font-bold text-[#2DD4BF]">Placement Tracker</h2>
        <p className="mt-1 text-sm text-gray-400">
          Save aggregate placement reports for your department. Placement rates
          are calculated from the cohort and placed counts.
        </p>
        <p className="mt-1 text-xs text-gray-500">
          Reports are private to your account and user-provided. Do not include
          candidate names or other identifying details.
        </p>
      </header>

      {(error || notice) && (
        <p
          role={error ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-sm ${
            error
              ? "border-red-500/30 bg-red-500/10 text-red-300"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          }`}
        >
          {error || notice}
        </p>
      )}

      <form
        onSubmit={(event) => void saveReport(event)}
        className="grid gap-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5 md:grid-cols-2"
      >
        <h3 className="font-semibold text-white md:col-span-2">
          {editingReportId ? "Edit placement report" : "Add aggregate report"}
        </h3>
        <label className="text-xs text-gray-400">
          Reporting year
          <input
            required
            type="number"
            min={2000}
            max={2100}
            step={1}
            value={form.reportingYear}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                reportingYear: event.target.value,
              }))
            }
            className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
          />
        </label>
        <label className="text-xs text-gray-400">
          Department
          <input
            required
            minLength={2}
            maxLength={191}
            value={form.department}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                department: event.target.value,
              }))
            }
            placeholder="e.g. Computer Science"
            className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
          />
        </label>
        <label className="text-xs text-gray-400">
          Cohort size
          <input
            required
            type="number"
            min={0}
            max={10000000}
            step={1}
            value={form.cohortSize}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                cohortSize: event.target.value,
              }))
            }
            className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
          />
        </label>
        <label className="text-xs text-gray-400">
          Candidates placed
          <input
            required
            type="number"
            min={0}
            max={10000000}
            step={1}
            value={form.placedCount}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                placedCount: event.target.value,
              }))
            }
            className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
          />
        </label>
        <label className="text-xs text-gray-400">
          Average package (LPA, optional)
          <input
            type="number"
            min={0.01}
            max={1000}
            step={0.01}
            value={form.averagePackageLpa}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                averagePackageLpa: event.target.value,
              }))
            }
            className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
          />
        </label>
        <label className="text-xs text-gray-400">
          Highest package (LPA, optional)
          <input
            type="number"
            min={0.01}
            max={1000}
            step={0.01}
            value={form.highestPackageLpa}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                highestPackageLpa: event.target.value,
              }))
            }
            className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
          />
        </label>
        <div className="flex flex-wrap gap-2 md:col-span-2">
          <button
            disabled={saving}
            className="rounded-xl bg-[#2DD4BF] px-4 py-2.5 text-sm font-bold text-gray-950 disabled:opacity-50"
          >
            {saving
              ? "Saving..."
              : editingReportId
                ? "Save changes"
                : "Save report"}
          </button>
          {editingReportId && (
            <button
              type="button"
              disabled={saving}
              onClick={resetForm}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-gray-300"
            >
              Cancel editing
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <p className="text-sm text-gray-400">Loading placement reports...</p>
      ) : reports.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/10 bg-[#161B27] p-6 text-sm text-gray-400">
          No placement reports saved yet. Add an aggregate report above to get
          started.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {reports.map((report) => {
            const busy = busyReportId === report.id;
            return (
              <article
                key={report.id}
                className="space-y-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-white">{report.department}</h3>
                    <p className="mt-1 text-xs text-gray-500">
                      Reporting year {report.reportingYear}
                    </p>
                  </div>
                  <span className="rounded-full border border-teal-400/20 bg-teal-400/10 px-2.5 py-1 text-xs text-teal-200">
                    Aggregate
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-white/[0.03] p-3">
                    <p className="text-xs text-gray-500">Candidates placed</p>
                    <p className="mt-1 text-lg font-bold text-white">
                      {report.placedCount}/{report.cohortSize}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/[0.03] p-3">
                    <p className="text-xs text-gray-500">Placement rate</p>
                    <p className="mt-1 text-lg font-bold text-teal-200">
                      {report.placementRate === null
                        ? "N/A"
                        : `${report.placementRate}%`}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/[0.03] p-3">
                    <p className="text-xs text-gray-500">Average package</p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      {formatPackage(report.averagePackageLpa)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/[0.03] p-3">
                    <p className="text-xs text-gray-500">Highest package</p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      {formatPackage(report.highestPackageLpa)}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 border-t border-white/[0.06] pt-3">
                  <button
                    type="button"
                    onClick={() => editReport(report)}
                    className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 hover:bg-white/[0.06]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void deleteReport(report)}
                    className="rounded-lg border border-red-400/20 px-3 py-2 text-xs text-red-200 hover:bg-red-400/10 disabled:opacity-50"
                  >
                    {busy ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
