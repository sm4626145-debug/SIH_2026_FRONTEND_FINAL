import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../api";

type RecognitionType = "AWARD" | "MEMBERSHIP" | "PATENT";
type RecognitionFilter = "ALL" | RecognitionType;

type AcademicRecognition = {
  id: string;
  type: RecognitionType;
  title: string;
  organization: string | null;
  year: number;
  referenceNumber: string | null;
  status: string | null;
};

type RecognitionForm = {
  type: RecognitionType;
  title: string;
  organization: string;
  year: string;
  referenceNumber: string;
  status: string;
};

const emptyForm = (): RecognitionForm => ({
  type: "AWARD",
  title: "",
  organization: "",
  year: String(new Date().getFullYear()),
  referenceNumber: "",
  status: "",
});

const typeLabels: Record<RecognitionType, string> = {
  AWARD: "Award",
  MEMBERSHIP: "Membership",
  PATENT: "Patent",
};

const typeColors: Record<RecognitionType, string> = {
  AWARD: "#FBBF24",
  MEMBERSHIP: "#38BDF8",
  PATENT: "#C084FC",
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function AcademicRecognitions() {
  const [recognitions, setRecognitions] = useState<AcademicRecognition[]>([]);
  const [filter, setFilter] = useState<RecognitionFilter>("ALL");
  const [form, setForm] = useState<RecognitionForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadRecognitions = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{ recognitions: AcademicRecognition[] }>(
        "/academic-recognitions",
      );
      setRecognitions(result.recognitions);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not load recognitions."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRecognitions();
  }, [loadRecognitions]);

  function startNewRecognition() {
    setEditingId(null);
    setForm(emptyForm());
    setError("");
    setNotice("");
    setShowForm(true);
  }

  function editRecognition(recognition: AcademicRecognition) {
    setEditingId(recognition.id);
    setForm({
      type: recognition.type,
      title: recognition.title,
      organization: recognition.organization ?? "",
      year: String(recognition.year),
      referenceNumber: recognition.referenceNumber ?? "",
      status: recognition.status ?? "",
    });
    setError("");
    setNotice("");
    setShowForm(true);
  }

  async function saveRecognition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const payload = {
      type: form.type,
      title: form.title.trim(),
      organization: form.organization.trim() || null,
      year: Number(form.year),
      referenceNumber:
        form.type === "PATENT" ? form.referenceNumber.trim() || null : null,
      status: form.type === "PATENT" ? form.status.trim() || null : null,
    };

    try {
      await apiRequest(
        editingId
          ? `/academic-recognitions/${encodeURIComponent(editingId)}`
          : "/academic-recognitions",
        {
          method: editingId ? "PUT" : "POST",
          body: JSON.stringify(payload),
        },
      );
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm());
      setNotice(editingId ? "Recognition updated." : "Recognition saved.");
      await loadRecognitions();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not save this recognition."));
    } finally {
      setSaving(false);
    }
  }

  async function deleteRecognition(recognition: AcademicRecognition) {
    if (!window.confirm(`Delete "${recognition.title}" from your recognitions?`)) {
      return;
    }
    setDeletingId(recognition.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/academic-recognitions/${encodeURIComponent(recognition.id)}`,
        { method: "DELETE" },
      );
      setNotice("Recognition deleted.");
      await loadRecognitions();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not delete this recognition."));
    } finally {
      setDeletingId(null);
    }
  }

  const filteredRecognitions = recognitions.filter(
    (recognition) => filter === "ALL" || recognition.type === filter,
  );
  const counts: Record<RecognitionType, number> = {
    AWARD: recognitions.filter((recognition) => recognition.type === "AWARD").length,
    MEMBERSHIP: recognitions.filter((recognition) => recognition.type === "MEMBERSHIP").length,
    PATENT: recognitions.filter((recognition) => recognition.type === "PATENT").length,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-white">Awards, Memberships & Patents</h3>
          <p className="mt-1 text-xs text-gray-500">
            Manage the recognitions you want to include in your academic portfolio.
          </p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={startNewRecognition}
            className="rounded-xl bg-[#34D399] px-4 py-2.5 text-sm font-bold text-gray-900 hover:bg-[#6EE7B7]"
          >
            Add recognition
          </button>
        )}
      </div>

      <p className="text-xs text-gray-600">
        Recognition details are user-provided; SkillBridge does not independently verify them.
      </p>

      {error && (
        <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">
          {notice}
        </p>
      )}

      {showForm && (
        <form onSubmit={saveRecognition} className="space-y-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
          <h4 className="text-sm font-bold text-white">
            {editingId ? "Edit recognition" : "New recognition"}
          </h4>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="text-xs text-gray-400">
              Category *
              <select
                required
                value={form.type}
                onChange={(event) => setForm((current) => ({
                  ...current,
                  type: event.target.value as RecognitionType,
                }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-[#111620] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
              >
                {Object.entries(typeLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-gray-400">
              {form.type === "AWARD" ? "Award year *" : form.type === "MEMBERSHIP" ? "Member since *" : "Filing year *"}
              <input
                required
                type="number"
                min="1900"
                max="2100"
                step="1"
                value={form.year}
                onChange={(event) => setForm((current) => ({ ...current, year: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
              />
            </label>
            <label className="text-xs text-gray-400 md:col-span-2">
              {form.type === "AWARD" ? "Award name *" : form.type === "MEMBERSHIP" ? "Membership or title *" : "Patent title *"}
              <input
                required
                minLength={2}
                maxLength={191}
                value={form.title}
                onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
                placeholder={form.type === "AWARD" ? "e.g. Outstanding Educator" : form.type === "MEMBERSHIP" ? "e.g. Senior Member" : "e.g. Adaptive Assessment Framework"}
              />
            </label>
            <label className="text-xs text-gray-400 md:col-span-2">
              {form.type === "AWARD" ? "Awarding organization *" : form.type === "MEMBERSHIP" ? "Professional organization *" : "Patent office or organization (optional)"}
              <input
                required={form.type !== "PATENT"}
                maxLength={191}
                value={form.organization}
                onChange={(event) => setForm((current) => ({ ...current, organization: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
                placeholder={form.type === "AWARD" ? "Awarding body" : form.type === "MEMBERSHIP" ? "e.g. IEEE" : "Optional"}
              />
            </label>
            {form.type === "PATENT" && (
              <>
                <label className="text-xs text-gray-400">
                  Patent number (optional)
                  <input
                    maxLength={100}
                    value={form.referenceNumber}
                    onChange={(event) => setForm((current) => ({ ...current, referenceNumber: event.target.value }))}
                    className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
                  />
                </label>
                <label className="text-xs text-gray-400">
                  Patent status (optional)
                  <input
                    maxLength={100}
                    value={form.status}
                    onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
                    className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
                    placeholder="e.g. Under examination"
                  />
                </label>
              </>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => { setShowForm(false); setError(""); }}
              disabled={saving}
              className="rounded-xl border border-white/[0.08] px-4 py-2.5 text-sm text-gray-300 hover:bg-white/[0.04] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#34D399] px-4 py-2.5 text-sm font-bold text-gray-900 hover:bg-[#6EE7B7] disabled:opacity-50"
            >
              {saving ? "Saving..." : editingId ? "Save changes" : "Save recognition"}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {(["ALL", "AWARD", "MEMBERSHIP", "PATENT"] as const).map((value) => {
          const label = value === "ALL"
            ? `All (${recognitions.length})`
            : `${typeLabels[value]}s (${counts[value]})`;
          const active = filter === value;
          const color = value === "ALL" ? "#34D399" : typeColors[value];
          return (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className="rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors"
              style={{
                color: active ? color : "#9CA3AF",
                borderColor: active ? `${color}50` : "rgba(255,255,255,0.08)",
                background: active ? `${color}12` : "transparent",
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-gray-500">Loading your recognitions...</p>
      ) : filteredRecognitions.length === 0 && !error ? (
        <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#161B27]/60 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-gray-300">
            {filter === "ALL" ? "No recognitions added yet" : `No ${typeLabels[filter]} records yet`}
          </p>
          <p className="mt-1 text-xs text-gray-500">Your saved records will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRecognitions.map((recognition) => (
            <article
              key={recognition.id}
              className="flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-[#161B27] p-4 sm:flex-row sm:items-start"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-semibold text-white">{recognition.title}</h4>
                  <span
                    className="rounded-full border px-2 py-0.5 text-[11px] font-medium"
                    style={{
                      color: typeColors[recognition.type],
                      borderColor: `${typeColors[recognition.type]}30`,
                      background: `${typeColors[recognition.type]}12`,
                    }}
                  >
                    {typeLabels[recognition.type]}
                  </span>
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  {recognition.type === "MEMBERSHIP" ? "Since " : recognition.type === "PATENT" ? "Filed " : ""}
                  {recognition.year}
                  {recognition.organization ? ` · ${recognition.organization}` : ""}
                </p>
                {recognition.type === "PATENT" && (recognition.referenceNumber || recognition.status) && (
                  <p className="mt-1 text-xs text-gray-400">
                    {recognition.referenceNumber && `Patent no. ${recognition.referenceNumber}`}
                    {recognition.referenceNumber && recognition.status && " · "}
                    {recognition.status}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => editRecognition(recognition)}
                  disabled={saving || deletingId !== null}
                  className="text-xs font-medium text-gray-400 hover:text-white disabled:opacity-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void deleteRecognition(recognition)}
                  disabled={saving || deletingId !== null}
                  className="text-xs font-medium text-red-300 hover:text-red-200 disabled:opacity-50"
                >
                  {deletingId === recognition.id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
