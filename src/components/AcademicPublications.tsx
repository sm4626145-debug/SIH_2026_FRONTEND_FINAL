import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../api";

type PublicationStatus = "PUBLISHED" | "UNDER_REVIEW" | "PREPRINT";

type AcademicPublication = {
  id: string;
  title: string;
  venue: string;
  year: number;
  citations: number;
  status: PublicationStatus;
};

type PublicationForm = {
  title: string;
  venue: string;
  year: string;
  citations: string;
  status: PublicationStatus;
};

const emptyForm: PublicationForm = {
  title: "",
  venue: "",
  year: String(new Date().getFullYear()),
  citations: "0",
  status: "PUBLISHED",
};

const statusLabels: Record<PublicationStatus, string> = {
  PUBLISHED: "Published",
  UNDER_REVIEW: "Under review",
  PREPRINT: "Preprint",
};

const statusColors: Record<PublicationStatus, string> = {
  PUBLISHED: "#34D399",
  UNDER_REVIEW: "#F59E0B",
  PREPRINT: "#A78BFA",
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function AcademicPublications() {
  const [publications, setPublications] = useState<AcademicPublication[]>([]);
  const [form, setForm] = useState<PublicationForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadPublications = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{ publications: AcademicPublication[] }>(
        "/academic-publications",
      );
      setPublications(result.publications);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not load publications."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPublications();
  }, [loadPublications]);

  function startNewPublication() {
    setEditingId(null);
    setForm({ ...emptyForm, year: String(new Date().getFullYear()) });
    setError("");
    setNotice("");
    setShowForm(true);
  }

  function editPublication(publication: AcademicPublication) {
    setEditingId(publication.id);
    setForm({
      title: publication.title,
      venue: publication.venue,
      year: String(publication.year),
      citations: String(publication.citations),
      status: publication.status,
    });
    setError("");
    setNotice("");
    setShowForm(true);
  }

  async function savePublication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    const payload = {
      title: form.title.trim(),
      venue: form.venue.trim(),
      year: Number(form.year),
      citations: Number(form.citations),
      status: form.status,
    };

    try {
      await apiRequest(
        editingId
          ? `/academic-publications/${encodeURIComponent(editingId)}`
          : "/academic-publications",
        {
          method: editingId ? "PUT" : "POST",
          body: JSON.stringify(payload),
        },
      );
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      setNotice(editingId ? "Publication updated." : "Publication saved.");
      await loadPublications();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not save this publication."));
    } finally {
      setSaving(false);
    }
  }

  async function deletePublication(publication: AcademicPublication) {
    if (!window.confirm(`Delete "${publication.title}" from your publications?`)) {
      return;
    }
    setDeletingId(publication.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/academic-publications/${encodeURIComponent(publication.id)}`,
        { method: "DELETE" },
      );
      setNotice("Publication deleted.");
      await loadPublications();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not delete this publication."));
    } finally {
      setDeletingId(null);
    }
  }

  const totalCitations = publications.reduce(
    (total, publication) => total + publication.citations,
    0,
  );
  const publishedCount = publications.filter(
    (publication) => publication.status === "PUBLISHED",
  ).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-white">Research Publications</h3>
          <p className="mt-1 text-xs text-gray-500">
            Add and manage publication details for your academic portfolio.
          </p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={startNewPublication}
            className="rounded-xl bg-[#34D399] px-4 py-2.5 text-sm font-bold text-gray-900 hover:bg-[#6EE7B7]"
          >
            Add publication
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: "Publications", value: publications.length },
          { label: "Published", value: publishedCount },
          { label: "Reported citations", value: totalCitations },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-white/[0.06] bg-[#161B27] p-4 text-center"
          >
            <p className="text-xl font-bold text-[#34D399]">{stat.value}</p>
            <p className="mt-1 text-xs text-gray-500">{stat.label}</p>
          </div>
        ))}
      </div>

      <p className="text-xs text-gray-600">
        Citation counts are supplied by you and are not independently verified by SkillBridge.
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
        <form onSubmit={savePublication} className="space-y-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
          <h4 className="text-sm font-bold text-white">
            {editingId ? "Edit publication" : "New publication"}
          </h4>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="text-xs text-gray-400 md:col-span-2">
              Title *
              <input
                required
                minLength={2}
                maxLength={191}
                value={form.title}
                onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
                placeholder="Publication title"
              />
            </label>
            <label className="text-xs text-gray-400 md:col-span-2">
              Journal or conference *
              <input
                required
                minLength={2}
                maxLength={191}
                value={form.venue}
                onChange={(event) => setForm((current) => ({ ...current, venue: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
                placeholder="Journal, conference, or publisher"
              />
            </label>
            <label className="text-xs text-gray-400">
              Publication year *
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
            <label className="text-xs text-gray-400">
              Citation count *
              <input
                required
                type="number"
                min="0"
                max="10000000"
                step="1"
                value={form.citations}
                onChange={(event) => setForm((current) => ({ ...current, citations: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
              />
            </label>
            <label className="text-xs text-gray-400 md:col-span-2">
              Status *
              <select
                required
                value={form.status}
                onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as PublicationStatus }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-[#111620] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
              >
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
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
              {saving ? "Saving..." : editingId ? "Save changes" : "Save publication"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-gray-500">Loading your publications...</p>
      ) : publications.length === 0 && !error ? (
        <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#161B27]/60 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-gray-300">No publications added yet</p>
          <p className="mt-1 text-xs text-gray-500">Your saved publications will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {publications.map((publication) => (
            <article
              key={publication.id}
              className="flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-[#161B27] p-4 sm:flex-row sm:items-start"
            >
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-semibold leading-snug text-white">{publication.title}</h4>
                <p className="mt-1 text-xs text-gray-500">{publication.venue} · {publication.year}</p>
                <p className="mt-2 text-xs text-gray-400">{publication.citations} reported citations</p>
              </div>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <span
                  className="rounded-full border px-2.5 py-1 text-xs font-medium"
                  style={{
                    color: statusColors[publication.status],
                    borderColor: `${statusColors[publication.status]}30`,
                    background: `${statusColors[publication.status]}12`,
                  }}
                >
                  {statusLabels[publication.status]}
                </span>
                <button
                  type="button"
                  onClick={() => editPublication(publication)}
                  disabled={saving || deletingId !== null}
                  className="text-xs font-medium text-gray-400 hover:text-white disabled:opacity-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void deletePublication(publication)}
                  disabled={saving || deletingId !== null}
                  className="text-xs font-medium text-red-300 hover:text-red-200 disabled:opacity-50"
                >
                  {deletingId === publication.id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
