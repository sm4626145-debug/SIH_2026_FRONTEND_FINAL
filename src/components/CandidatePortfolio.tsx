import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../api";
import CandidateProfileEditor from "./CandidateProfile";

type ProjectStatus = "IN_PROGRESS" | "COMPLETED";

type PortfolioProject = {
  id: string;
  title: string;
  description: string;
  technologies: string[];
  repositoryUrl: string | null;
  liveUrl: string | null;
  status: ProjectStatus;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type PortfolioCertification = {
  id: string;
  title: string;
  issuer: string;
  credentialId: string | null;
  credentialUrl: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type PortfolioLink = {
  id: string;
  label: string;
  url: string;
  createdAt: string;
  updatedAt: string;
};

type PortfolioData = {
  projects: PortfolioProject[];
  certifications: PortfolioCertification[];
  links: PortfolioLink[];
};

type ProjectForm = {
  title: string;
  description: string;
  technologiesText: string;
  repositoryUrl: string;
  liveUrl: string;
  status: ProjectStatus;
  startedAt: string;
  completedAt: string;
};

type CertificationForm = {
  title: string;
  issuer: string;
  credentialId: string;
  credentialUrl: string;
  issuedAt: string;
  expiresAt: string;
};

type LinkForm = {
  label: string;
  url: string;
};

const emptyPortfolio: PortfolioData = {
  projects: [],
  certifications: [],
  links: [],
};

const emptyProjectForm: ProjectForm = {
  title: "",
  description: "",
  technologiesText: "",
  repositoryUrl: "",
  liveUrl: "",
  status: "COMPLETED",
  startedAt: "",
  completedAt: "",
};

const emptyCertificationForm: CertificationForm = {
  title: "",
  issuer: "",
  credentialId: "",
  credentialUrl: "",
  issuedAt: "",
  expiresAt: "",
};

const emptyLinkForm: LinkForm = { label: "", url: "" };

function requestMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function displayDate(value: string | null): string {
  if (!value) return "Not provided";
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString();
}

export default function CandidatePortfolio() {
  const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingRecord, setSavingRecord] = useState<
    "project" | "certification" | "link" | null
  >(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [projectForm, setProjectForm] = useState<ProjectForm>(emptyProjectForm);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [certificationForm, setCertificationForm] =
    useState<CertificationForm>(emptyCertificationForm);
  const [editingCertificationId, setEditingCertificationId] = useState<
    string | null
  >(null);
  const [linkForm, setLinkForm] = useState<LinkForm>(emptyLinkForm);
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<PortfolioData>("/portfolio")
      .then((result) => {
        if (active) setPortfolio(result);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestMessage(requestError, "Could not load your portfolio."),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function clearMessages() {
    setError("");
    setNotice("");
  }

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearMessages();
    setSavingRecord("project");
    const body = {
      title: projectForm.title,
      description: projectForm.description,
      technologies: projectForm.technologiesText
        .split(",")
        .map((technology) => technology.trim())
        .filter(Boolean),
      repositoryUrl: projectForm.repositoryUrl.trim() || null,
      liveUrl: projectForm.liveUrl.trim() || null,
      status: projectForm.status,
      startedAt: projectForm.startedAt || null,
      completedAt: projectForm.completedAt || null,
    };
    try {
      const path = editingProjectId
        ? `/portfolio/projects/${encodeURIComponent(editingProjectId)}`
        : "/portfolio/projects";
      const result = await apiRequest<{ project: PortfolioProject }>(path, {
        method: editingProjectId ? "PATCH" : "POST",
        body: JSON.stringify(body),
      });
      setPortfolio((current) => ({
        ...(current ?? emptyPortfolio),
        projects: [
          result.project,
          ...(current?.projects ?? []).filter(
            (project) => project.id !== result.project.id,
          ),
        ],
      }));
      setProjectForm(emptyProjectForm);
      setEditingProjectId(null);
      setNotice("Project saved to your portfolio.");
    } catch (requestError) {
      setError(requestMessage(requestError, "Could not save this project."));
    } finally {
      setSavingRecord(null);
    }
  }

  function editProject(project: PortfolioProject) {
    setProjectForm({
      title: project.title,
      description: project.description,
      technologiesText: project.technologies.join(", "),
      repositoryUrl: project.repositoryUrl ?? "",
      liveUrl: project.liveUrl ?? "",
      status: project.status,
      startedAt: project.startedAt?.slice(0, 10) ?? "",
      completedAt: project.completedAt?.slice(0, 10) ?? "",
    });
    setEditingProjectId(project.id);
    clearMessages();
  }

  async function deleteProject(project: PortfolioProject) {
    if (!window.confirm(`Delete “${project.title}” from your portfolio?`)) return;
    clearMessages();
    setSavingRecord("project");
    try {
      await apiRequest<void>(
        `/portfolio/projects/${encodeURIComponent(project.id)}`,
        { method: "DELETE" },
      );
      setPortfolio((current) =>
        current
          ? {
              ...current,
              projects: current.projects.filter((item) => item.id !== project.id),
            }
          : current,
      );
      if (editingProjectId === project.id) {
        setProjectForm(emptyProjectForm);
        setEditingProjectId(null);
      }
      setNotice("Project removed from your portfolio.");
    } catch (requestError) {
      setError(requestMessage(requestError, "Could not delete this project."));
    } finally {
      setSavingRecord(null);
    }
  }

  async function saveCertification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearMessages();
    setSavingRecord("certification");
    const body = {
      title: certificationForm.title,
      issuer: certificationForm.issuer,
      credentialId: certificationForm.credentialId.trim() || null,
      credentialUrl: certificationForm.credentialUrl.trim() || null,
      issuedAt: certificationForm.issuedAt || null,
      expiresAt: certificationForm.expiresAt || null,
    };
    try {
      const path = editingCertificationId
        ? `/portfolio/certifications/${encodeURIComponent(editingCertificationId)}`
        : "/portfolio/certifications";
      const result = await apiRequest<{
        certification: PortfolioCertification;
      }>(path, {
        method: editingCertificationId ? "PATCH" : "POST",
        body: JSON.stringify(body),
      });
      setPortfolio((current) => ({
        ...(current ?? emptyPortfolio),
        certifications: [
          result.certification,
          ...(current?.certifications ?? []).filter(
            (item) => item.id !== result.certification.id,
          ),
        ],
      }));
      setCertificationForm(emptyCertificationForm);
      setEditingCertificationId(null);
      setNotice("Certification saved to your portfolio.");
    } catch (requestError) {
      setError(
        requestMessage(requestError, "Could not save this certification."),
      );
    } finally {
      setSavingRecord(null);
    }
  }

  function editCertification(certification: PortfolioCertification) {
    setCertificationForm({
      title: certification.title,
      issuer: certification.issuer,
      credentialId: certification.credentialId ?? "",
      credentialUrl: certification.credentialUrl ?? "",
      issuedAt: certification.issuedAt?.slice(0, 10) ?? "",
      expiresAt: certification.expiresAt?.slice(0, 10) ?? "",
    });
    setEditingCertificationId(certification.id);
    clearMessages();
  }

  async function deleteCertification(certification: PortfolioCertification) {
    if (!window.confirm(`Delete “${certification.title}” from your portfolio?`)) {
      return;
    }
    clearMessages();
    setSavingRecord("certification");
    try {
      await apiRequest<void>(
        `/portfolio/certifications/${encodeURIComponent(certification.id)}`,
        { method: "DELETE" },
      );
      setPortfolio((current) =>
        current
          ? {
              ...current,
              certifications: current.certifications.filter(
                (item) => item.id !== certification.id,
              ),
            }
          : current,
      );
      if (editingCertificationId === certification.id) {
        setCertificationForm(emptyCertificationForm);
        setEditingCertificationId(null);
      }
      setNotice("Certification removed from your portfolio.");
    } catch (requestError) {
      setError(
        requestMessage(requestError, "Could not delete this certification."),
      );
    } finally {
      setSavingRecord(null);
    }
  }

  async function saveLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearMessages();
    setSavingRecord("link");
    try {
      const path = editingLinkId
        ? `/portfolio/links/${encodeURIComponent(editingLinkId)}`
        : "/portfolio/links";
      const result = await apiRequest<{ link: PortfolioLink }>(path, {
        method: editingLinkId ? "PATCH" : "POST",
        body: JSON.stringify(linkForm),
      });
      setPortfolio((current) => ({
        ...(current ?? emptyPortfolio),
        links: [
          result.link,
          ...(current?.links ?? []).filter((item) => item.id !== result.link.id),
        ],
      }));
      setLinkForm(emptyLinkForm);
      setEditingLinkId(null);
      setNotice("Link saved to your portfolio.");
    } catch (requestError) {
      setError(requestMessage(requestError, "Could not save this link."));
    } finally {
      setSavingRecord(null);
    }
  }

  async function deleteLink(link: PortfolioLink) {
    if (!window.confirm(`Delete the “${link.label}” link?`)) return;
    clearMessages();
    setSavingRecord("link");
    try {
      await apiRequest<void>(`/portfolio/links/${encodeURIComponent(link.id)}`, {
        method: "DELETE",
      });
      setPortfolio((current) =>
        current
          ? {
              ...current,
              links: current.links.filter((item) => item.id !== link.id),
            }
          : current,
      );
      if (editingLinkId === link.id) {
        setLinkForm(emptyLinkForm);
        setEditingLinkId(null);
      }
      setNotice("Link removed from your portfolio.");
    } catch (requestError) {
      setError(requestMessage(requestError, "Could not delete this link."));
    } finally {
      setSavingRecord(null);
    }
  }

  if (loading) {
    return <p className="text-sm text-gray-400">Loading your portfolio...</p>;
  }
  if (!portfolio) {
    return (
      <div className="space-y-3">
        <p
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          {error || "Your portfolio could not be loaded."}
        </p>
        <button
          onClick={() => window.location.reload()}
          className="rounded-lg border border-white/10 px-3 py-2 text-sm text-gray-300 hover:bg-white/5"
        >
          Reload page
        </button>
      </div>
    );
  }

  const fieldClass =
    "mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white";
  const labelClass = "block text-xs font-medium text-gray-400";
  const actionClass =
    "rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-gray-300 hover:bg-white/[0.05] disabled:opacity-50";

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-bold text-emerald-300">My portfolio</h2>
        <p className="mt-1 text-sm text-gray-500">
          Add projects, credentials, and professional links using your own
          records.
        </p>
      </header>

      <details open className="rounded-2xl border border-white/[0.06] bg-[#161B27] p-5">
        <summary className="cursor-pointer text-sm font-semibold text-white">
          Personal profile
        </summary>
        <div className="mt-5">
          <CandidateProfileEditor />
        </div>
      </details>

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

      <p className="rounded-xl border border-white/[0.06] bg-[#161B27] px-4 py-3 text-xs leading-relaxed text-gray-500">
        Projects, certifications, and professional links remain private to your
        account. Candidate profile visibility is controlled separately above;
        only opted-in profile details appear in Industry Candidate Search.
      </p>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-white">Projects</h3>
            <p className="mt-1 text-xs text-gray-500">
              Describe what you built and link to a repository or live version.
            </p>
          </div>
          <span className="text-xs text-gray-500">
            {portfolio.projects.length} saved
          </span>
        </div>

        <form
          onSubmit={(event) => void saveProject(event)}
          className="grid gap-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5 md:grid-cols-2"
        >
          <h4 className="text-sm font-semibold text-emerald-200 md:col-span-2">
            {editingProjectId ? "Edit project" : "Add a project"}
          </h4>
          <label className={labelClass}>
            Project title
            <input
              required
              minLength={2}
              maxLength={191}
              value={projectForm.title}
              onChange={(event) =>
                setProjectForm({ ...projectForm, title: event.target.value })
              }
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Technologies (comma-separated)
            <input
              maxLength={1000}
              placeholder="React, TypeScript, MySQL"
              value={projectForm.technologiesText}
              onChange={(event) =>
                setProjectForm({
                  ...projectForm,
                  technologiesText: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <label className={`${labelClass} md:col-span-2`}>
            Description
            <textarea
              required
              minLength={10}
              maxLength={3000}
              rows={3}
              value={projectForm.description}
              onChange={(event) =>
                setProjectForm({
                  ...projectForm,
                  description: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Repository URL
            <input
              type="url"
              maxLength={2048}
              placeholder="https://github.com/..."
              value={projectForm.repositoryUrl}
              onChange={(event) =>
                setProjectForm({
                  ...projectForm,
                  repositoryUrl: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Live project URL
            <input
              type="url"
              maxLength={2048}
              placeholder="https://..."
              value={projectForm.liveUrl}
              onChange={(event) =>
                setProjectForm({ ...projectForm, liveUrl: event.target.value })
              }
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Status
            <select
              value={projectForm.status}
              onChange={(event) =>
                setProjectForm({
                  ...projectForm,
                    status:
                      event.target.value === "IN_PROGRESS"
                        ? "IN_PROGRESS"
                        : "COMPLETED",
                })
              }
              className={fieldClass}
            >
              <option value="COMPLETED">Completed</option>
              <option value="IN_PROGRESS">In progress</option>
            </select>
          </label>
          <label className={labelClass}>
            Start date
            <input
              type="date"
              value={projectForm.startedAt}
              onChange={(event) =>
                setProjectForm({
                  ...projectForm,
                  startedAt: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Completion date
            <input
              type="date"
              value={projectForm.completedAt}
              onChange={(event) =>
                setProjectForm({
                  ...projectForm,
                  completedAt: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <button
              disabled={savingRecord === "project"}
              className="rounded-xl bg-emerald-300 px-4 py-2.5 text-sm font-bold text-gray-950 hover:bg-emerald-200 disabled:opacity-50"
            >
              {savingRecord === "project"
                ? "Saving..."
                : editingProjectId
                  ? "Save project"
                  : "Add project"}
            </button>
            {editingProjectId && (
              <button
                type="button"
                onClick={() => {
                  setProjectForm(emptyProjectForm);
                  setEditingProjectId(null);
                }}
                className={actionClass}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>

        {portfolio.projects.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-gray-400">
            No projects saved yet. Add your first project above.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {portfolio.projects.map((project) => (
              <article
                key={project.id}
                className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="font-semibold text-white">{project.title}</h4>
                    <p className="mt-1 text-xs text-gray-500">
                      {project.status === "COMPLETED" ? "Completed" : "In progress"}
                      {project.startedAt
                        ? ` · Started ${displayDate(project.startedAt)}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => editProject(project)}
                      className={actionClass}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={savingRecord === "project"}
                      onClick={() => void deleteProject(project)}
                      className={actionClass}
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-400">
                  {project.description}
                </p>
                {project.technologies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {project.technologies.map((technology) => (
                      <span
                        key={technology}
                        className="rounded-full border border-emerald-300/15 bg-emerald-300/[0.06] px-2.5 py-1 text-[11px] text-emerald-200"
                      >
                        {technology}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-3 text-xs">
                  {project.repositoryUrl && (
                    <a
                      href={project.repositoryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-emerald-200 hover:text-emerald-100"
                    >
                      Repository ↗
                    </a>
                  )}
                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-cyan-200 hover:text-cyan-100"
                    >
                      Live project ↗
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-white">Certifications</h3>
            <p className="mt-1 text-xs text-gray-500">
              Record credentials you have earned. Entries are not independently
              verified.
            </p>
          </div>
          <span className="text-xs text-gray-500">
            {portfolio.certifications.length} saved
          </span>
        </div>

        <form
          onSubmit={(event) => void saveCertification(event)}
          className="grid gap-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5 md:grid-cols-2"
        >
          <h4 className="text-sm font-semibold text-emerald-200 md:col-span-2">
            {editingCertificationId ? "Edit certification" : "Add a certification"}
          </h4>
          <label className={labelClass}>
            Certification name
            <input
              required
              minLength={2}
              maxLength={191}
              value={certificationForm.title}
              onChange={(event) =>
                setCertificationForm({
                  ...certificationForm,
                  title: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Issuing organization
            <input
              required
              minLength={2}
              maxLength={191}
              value={certificationForm.issuer}
              onChange={(event) =>
                setCertificationForm({
                  ...certificationForm,
                  issuer: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Credential ID (optional)
            <input
              maxLength={100}
              value={certificationForm.credentialId}
              onChange={(event) =>
                setCertificationForm({
                  ...certificationForm,
                  credentialId: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Credential verification URL
            <input
              type="url"
              maxLength={2048}
              placeholder="https://..."
              value={certificationForm.credentialUrl}
              onChange={(event) =>
                setCertificationForm({
                  ...certificationForm,
                  credentialUrl: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Issue date
            <input
              type="date"
              value={certificationForm.issuedAt}
              onChange={(event) =>
                setCertificationForm({
                  ...certificationForm,
                  issuedAt: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Expiry date (optional)
            <input
              type="date"
              value={certificationForm.expiresAt}
              onChange={(event) =>
                setCertificationForm({
                  ...certificationForm,
                  expiresAt: event.target.value,
                })
              }
              className={fieldClass}
            />
          </label>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <button
              disabled={savingRecord === "certification"}
              className="rounded-xl bg-emerald-300 px-4 py-2.5 text-sm font-bold text-gray-950 hover:bg-emerald-200 disabled:opacity-50"
            >
              {savingRecord === "certification"
                ? "Saving..."
                : editingCertificationId
                  ? "Save certification"
                  : "Add certification"}
            </button>
            {editingCertificationId && (
              <button
                type="button"
                onClick={() => {
                  setCertificationForm(emptyCertificationForm);
                  setEditingCertificationId(null);
                }}
                className={actionClass}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>

        {portfolio.certifications.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-gray-400">
            No certifications saved yet. Add credentials you have earned.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {portfolio.certifications.map((certification) => (
              <article
                key={certification.id}
                className="flex flex-col gap-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="font-semibold text-white">
                      {certification.title}
                    </h4>
                    <p className="mt-1 text-sm text-gray-400">
                      {certification.issuer}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => editCertification(certification)}
                      className={actionClass}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={savingRecord === "certification"}
                      onClick={() => void deleteCertification(certification)}
                      className={actionClass}
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <p className="text-xs text-gray-500">
                  Issued: {displayDate(certification.issuedAt)}
                  {certification.expiresAt
                    ? ` · Expires: ${displayDate(certification.expiresAt)}`
                    : ""}
                </p>
                {certification.credentialId && (
                  <p className="text-xs text-gray-500">
                    Credential ID: {certification.credentialId}
                  </p>
                )}
                {certification.credentialUrl && (
                  <a
                    href={certification.credentialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-emerald-200 hover:text-emerald-100"
                  >
                    Verify credential ↗
                  </a>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-white">Professional links</h3>
            <p className="mt-1 text-xs text-gray-500">
              Add your personal website, GitHub, LinkedIn, or another profile.
            </p>
          </div>
          <span className="text-xs text-gray-500">
            {portfolio.links.length} saved
          </span>
        </div>

        <form
          onSubmit={(event) => void saveLink(event)}
          className="grid gap-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5 md:grid-cols-2"
        >
          <h4 className="text-sm font-semibold text-emerald-200 md:col-span-2">
            {editingLinkId ? "Edit link" : "Add a link"}
          </h4>
          <label className={labelClass}>
            Label
            <input
              required
              minLength={2}
              maxLength={80}
              placeholder="GitHub"
              value={linkForm.label}
              onChange={(event) =>
                setLinkForm({ ...linkForm, label: event.target.value })
              }
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            URL
            <input
              required
              type="url"
              maxLength={2048}
              placeholder="https://..."
              value={linkForm.url}
              onChange={(event) =>
                setLinkForm({ ...linkForm, url: event.target.value })
              }
              className={fieldClass}
            />
          </label>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <button
              disabled={savingRecord === "link"}
              className="rounded-xl bg-emerald-300 px-4 py-2.5 text-sm font-bold text-gray-950 hover:bg-emerald-200 disabled:opacity-50"
            >
              {savingRecord === "link"
                ? "Saving..."
                : editingLinkId
                  ? "Save link"
                  : "Add link"}
            </button>
            {editingLinkId && (
              <button
                type="button"
                onClick={() => {
                  setLinkForm(emptyLinkForm);
                  setEditingLinkId(null);
                }}
                className={actionClass}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>

        {portfolio.links.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-gray-400">
            No links saved yet. Add a profile link above.
          </p>
        ) : (
          <ul className="space-y-2">
            {portfolio.links.map((link) => (
              <li
                key={link.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#161B27] p-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{link.label}</p>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 block truncate text-xs text-cyan-200 hover:text-cyan-100"
                  >
                    {link.url} ↗
                  </a>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLinkForm({ label: link.label, url: link.url });
                      setEditingLinkId(link.id);
                      clearMessages();
                    }}
                    className={actionClass}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={savingRecord === "link"}
                    onClick={() => void deleteLink(link)}
                    className={actionClass}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
