import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../api";

type ProjectStatus = "ACTIVE" | "ON_HOLD" | "COMPLETED";

type AcademicResearchProject = {
  id: string;
  title: string;
  funder: string | null;
  fundingAmount: number | null;
  status: ProjectStatus;
  progress: number;
  startsAt: string | null;
  endsAt: string | null;
  teamSize: number | null;
};

type ProjectForm = {
  title: string;
  funder: string;
  fundingAmount: string;
  status: ProjectStatus;
  progress: string;
  startsAt: string;
  endsAt: string;
  teamSize: string;
};

const emptyForm = (): ProjectForm => ({
  title: "",
  funder: "",
  fundingAmount: "",
  status: "ACTIVE",
  progress: "0",
  startsAt: "",
  endsAt: "",
  teamSize: "",
});

const statusLabels: Record<ProjectStatus, string> = {
  ACTIVE: "Active",
  ON_HOLD: "On hold",
  COMPLETED: "Completed",
};

const statusColors: Record<ProjectStatus, string> = {
  ACTIVE: "#34D399",
  ON_HOLD: "#F59E0B",
  COMPLETED: "#94A3B8",
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function formatDate(value: string | null): string {
  return value
    ? new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
        year: "numeric",
        month: "short",
      })
    : "";
}

function formatInr(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

export default function AcademicResearchProjects() {
  const [projects, setProjects] = useState<AcademicResearchProject[]>([]);
  const [form, setForm] = useState<ProjectForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadProjects = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{ projects: AcademicResearchProject[] }>(
        "/academic-research-projects",
      );
      setProjects(result.projects);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not load research projects."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  function startNewProject() {
    setEditingId(null);
    setForm(emptyForm());
    setError("");
    setNotice("");
    setShowForm(true);
  }

  function editProject(project: AcademicResearchProject) {
    setEditingId(project.id);
    setForm({
      title: project.title,
      funder: project.funder ?? "",
      fundingAmount: project.fundingAmount === null ? "" : String(project.fundingAmount),
      status: project.status,
      progress: String(project.progress),
      startsAt: project.startsAt ?? "",
      endsAt: project.endsAt ?? "",
      teamSize: project.teamSize === null ? "" : String(project.teamSize),
    });
    setError("");
    setNotice("");
    setShowForm(true);
  }

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const payload = {
      title: form.title.trim(),
      funder: form.funder.trim() || null,
      fundingAmount: form.fundingAmount === "" ? null : Number(form.fundingAmount),
      status: form.status,
      progress: Number(form.progress),
      startsAt: form.startsAt || null,
      endsAt: form.endsAt || null,
      teamSize: form.teamSize === "" ? null : Number(form.teamSize),
    };

    try {
      await apiRequest(
        editingId
          ? `/academic-research-projects/${encodeURIComponent(editingId)}`
          : "/academic-research-projects",
        {
          method: editingId ? "PUT" : "POST",
          body: JSON.stringify(payload),
        },
      );
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm());
      setNotice(editingId ? "Research project updated." : "Research project saved.");
      await loadProjects();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not save this research project."));
    } finally {
      setSaving(false);
    }
  }

  async function deleteProject(project: AcademicResearchProject) {
    if (!window.confirm(`Delete "${project.title}" from your research projects?`)) {
      return;
    }
    setDeletingId(project.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/academic-research-projects/${encodeURIComponent(project.id)}`,
        { method: "DELETE" },
      );
      setNotice("Research project deleted.");
      await loadProjects();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not delete this research project."));
    } finally {
      setDeletingId(null);
    }
  }

  const activeCount = projects.filter((project) => project.status === "ACTIVE").length;
  const completedCount = projects.filter((project) => project.status === "COMPLETED").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-white">Research Projects</h3>
          <p className="mt-1 text-xs text-gray-500">
            Manage projects and their reported funding, timelines, and progress.
          </p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={startNewProject}
            className="rounded-xl bg-[#34D399] px-4 py-2.5 text-sm font-bold text-gray-900 hover:bg-[#6EE7B7]"
          >
            Add project
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          { label: "Projects", value: projects.length },
          { label: "Active", value: activeCount },
          { label: "Completed", value: completedCount },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-white/[0.06] bg-[#161B27] p-4 text-center"
          >
            <p className="text-xl font-bold text-[#34D399]">{loading ? "…" : stat.value}</p>
            <p className="mt-1 text-xs text-gray-500">{stat.label}</p>
          </div>
        ))}
      </div>

      <p className="text-xs text-gray-600">
        Project details and funding amounts are user-provided; SkillBridge does not independently verify them.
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
        <form onSubmit={saveProject} className="space-y-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
          <h4 className="text-sm font-bold text-white">
            {editingId ? "Edit research project" : "New research project"}
          </h4>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="text-xs text-gray-400 md:col-span-2">
              Project title *
              <input
                required
                minLength={2}
                maxLength={191}
                value={form.title}
                onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
                placeholder="Research project title"
              />
            </label>
            <label className="text-xs text-gray-400">
              Funding organization
              <input
                maxLength={191}
                value={form.funder}
                onChange={(event) => setForm((current) => ({ ...current, funder: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
                placeholder="Optional"
              />
            </label>
            <label className="text-xs text-gray-400">
              Funding amount (INR)
              <input
                type="number"
                min="0.01"
                max="999999999999.99"
                step="0.01"
                value={form.fundingAmount}
                onChange={(event) => setForm((current) => ({ ...current, fundingAmount: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
                placeholder="Optional"
              />
            </label>
            <label className="text-xs text-gray-400">
              Status *
              <select
                required
                value={form.status}
                onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as ProjectStatus }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-[#111620] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
              >
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-gray-400">
              Progress (%) *
              <input
                required
                type="number"
                min="0"
                max="100"
                step="1"
                value={form.progress}
                onChange={(event) => setForm((current) => ({ ...current, progress: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
              />
            </label>
            <label className="text-xs text-gray-400">
              Team size
              <input
                type="number"
                min="1"
                max="1000"
                step="1"
                value={form.teamSize}
                onChange={(event) => setForm((current) => ({ ...current, teamSize: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
                placeholder="Optional"
              />
            </label>
            <label className="text-xs text-gray-400">
              Start date
              <input
                type="date"
                value={form.startsAt}
                onChange={(event) => setForm((current) => ({ ...current, startsAt: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
              />
            </label>
            <label className="text-xs text-gray-400">
              End date
              <input
                type="date"
                value={form.endsAt}
                onChange={(event) => setForm((current) => ({ ...current, endsAt: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-[#34D399]/50"
              />
              <span className="mt-1 block text-[11px] text-gray-600">
                The end date cannot be before the start date.
              </span>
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
              {saving ? "Saving..." : editingId ? "Save changes" : "Save project"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-gray-500">Loading your research projects...</p>
      ) : projects.length === 0 && !error ? (
        <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#161B27]/60 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-gray-300">No research projects added yet</p>
          <p className="mt-1 text-xs text-gray-500">Your saved projects will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((project) => (
            <article
              key={project.id}
              className="space-y-3 rounded-xl border border-white/[0.06] bg-[#161B27] p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-white">{project.title}</h4>
                  {(project.funder || project.startsAt || project.endsAt) && (
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500">
                      {project.funder && <span>{project.funder}</span>}
                      {(project.startsAt || project.endsAt) && (
                        <span>
                          {formatDate(project.startsAt) || "Start date not set"}
                          {" – "}
                          {formatDate(project.endsAt) || "End date not set"}
                        </span>
                      )}
                    </p>
                  )}
                  {project.teamSize !== null && (
                    <p className="mt-1 text-xs text-gray-500">
                      {project.teamSize} researcher{project.teamSize === 1 ? "" : "s"}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span
                    className="rounded-full border px-2.5 py-1 text-xs font-medium"
                    style={{
                      color: statusColors[project.status],
                      borderColor: `${statusColors[project.status]}30`,
                      background: `${statusColors[project.status]}12`,
                    }}
                  >
                    {statusLabels[project.status]}
                  </span>
                  <button
                    type="button"
                    onClick={() => editProject(project)}
                    disabled={saving || deletingId !== null}
                    className="text-xs font-medium text-gray-400 hover:text-white disabled:opacity-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteProject(project)}
                    disabled={saving || deletingId !== null}
                    className="text-xs font-medium text-red-300 hover:text-red-200 disabled:opacity-50"
                  >
                    {deletingId === project.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>

              {project.fundingAmount !== null && (
                <p className="text-xs font-medium text-[#6EE7B7]">
                  Reported funding: {formatInr(project.fundingAmount)}
                </p>
              )}

              <div>
                <div className="mb-1 flex justify-between text-xs text-gray-500">
                  <span>Reported progress</span>
                  <span>{project.progress}%</span>
                </div>
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]"
                  role="progressbar"
                  aria-label={`${project.title} progress`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={project.progress}
                >
                  <div
                    className="h-full rounded-full bg-[#34D399]"
                    style={{ width: `${project.progress}%` }}
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
