import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { ApiRole } from "../api";
import { apiRequest } from "../api";

type Mentor = {
  id: string;
  name: string;
  role: "INDUSTRY" | "ACADEMICIAN";
  headline: string;
  bio: string;
  expertise: string[];
  acceptingRequests: boolean;
  organization: string | null;
  designation: string | null;
};

type MentorRequest = {
  id: string;
  topic: string;
  message: string;
  status: "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED";
  scheduledAt: string | null;
  meetingUrl: string | null;
  createdAt: string;
  updatedAt: string;
  candidate: {
    name: string;
    university: string | null;
    course: string | null;
    studyYear: string | null;
  };
  mentor: Mentor;
};

type MentorProfileForm = {
  headline: string;
  bio: string;
  expertise: string;
  acceptingRequests: boolean;
};

type SessionForm = {
  scheduledAt: string;
  meetingUrl: string;
};

type MentorshipData = {
  mentors: Mentor[];
  profile: Mentor | null;
  requests: MentorRequest[];
};

const emptyProfile: MentorProfileForm = {
  headline: "",
  bio: "",
  expertise: "",
  acceptingRequests: true,
};

const emptySession: SessionForm = {
  scheduledAt: "",
  meetingUrl: "",
};

const requestStatusLabels: Record<MentorRequest["status"], string> = {
  PENDING: "Awaiting mentor",
  ACCEPTED: "Scheduled",
  DECLINED: "Declined",
  CANCELLED: "Cancelled",
};

const requestStatusStyles: Record<MentorRequest["status"], string> = {
  PENDING: "bg-amber-400/10 text-amber-200",
  ACCEPTED: "bg-emerald-400/10 text-emerald-200",
  DECLINED: "bg-rose-400/10 text-rose-200",
  CANCELLED: "bg-gray-400/10 text-gray-300",
};

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function formatDate(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function Mentorship({ role }: { role: ApiRole }) {
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [profile, setProfile] = useState<Mentor | null>(null);
  const [requests, setRequests] = useState<MentorRequest[]>([]);
  const [profileForm, setProfileForm] =
    useState<MentorProfileForm>(emptyProfile);
  const [sessionForm, setSessionForm] = useState<SessionForm>(emptySession);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [requestingMentorId, setRequestingMentorId] = useState<string | null>(
    null,
  );
  const [requestForm, setRequestForm] = useState({ topic: "", message: "" });
  const [schedulingRequestId, setSchedulingRequestId] = useState<string | null>(
    null,
  );

  const loadMentorship = useCallback(async () => {
    setError("");
    try {
      const data = await apiRequest<MentorshipData>("/mentorship");
      setMentors(data.mentors);
      setProfile(data.profile);
      setRequests(data.requests);
      if (data.profile) {
        setProfileForm({
          headline: data.profile.headline,
          bio: data.profile.bio,
          expertise: data.profile.expertise.join(", "),
          acceptingRequests: data.profile.acceptingRequests,
        });
      } else if (role === "INDUSTRY" || role === "ACADEMICIAN") {
        setProfileForm(emptyProfile);
      }
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not load mentorship data."));
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    void loadMentorship();
  }, [loadMentorship]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingProfile(true);
    setError("");
    setNotice("");
    const expertise = profileForm.expertise
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    try {
      await apiRequest("/mentorship/profile", {
        method: "PUT",
        body: JSON.stringify({
          headline: profileForm.headline,
          bio: profileForm.bio,
          expertise,
          acceptingRequests: profileForm.acceptingRequests,
        }),
      });
      setNotice("Mentor profile saved.");
      await loadMentorship();
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not save your mentor profile."));
    } finally {
      setSavingProfile(false);
    }
  }

  async function sendRequest(event: FormEvent<HTMLFormElement>, mentor: Mentor) {
    event.preventDefault();
    setBusyRequestId(mentor.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/mentorship/mentors/${encodeURIComponent(mentor.id)}/requests`, {
        method: "POST",
        body: JSON.stringify(requestForm),
      });
      setRequestingMentorId(null);
      setRequestForm({ topic: "", message: "" });
      setNotice(`Your request was sent to ${mentor.name}.`);
      await loadMentorship();
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not send this mentorship request."));
    } finally {
      setBusyRequestId(null);
    }
  }

  async function decideRequest(
    request: MentorRequest,
    decision: "accept" | "decline",
  ) {
    setBusyRequestId(request.id);
    setError("");
    setNotice("");
    try {
      const body =
        decision === "accept"
          ? {
              scheduledAt: new Date(sessionForm.scheduledAt).toISOString(),
              meetingUrl: sessionForm.meetingUrl,
            }
          : undefined;
      await apiRequest(
        `/mentorship/requests/${encodeURIComponent(request.id)}/${decision}`,
        {
          method: "POST",
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        },
      );
      setSchedulingRequestId(null);
      setSessionForm(emptySession);
      setNotice(
        decision === "accept"
          ? "Session scheduled and request accepted."
          : "Mentorship request declined.",
      );
      await loadMentorship();
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not update this request."));
    } finally {
      setBusyRequestId(null);
    }
  }

  async function cancelRequest(request: MentorRequest) {
    setBusyRequestId(request.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/mentorship/requests/${encodeURIComponent(request.id)}/cancel`,
        { method: "POST" },
      );
      setNotice("Mentorship request or session cancelled.");
      await loadMentorship();
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not cancel this request."));
    } finally {
      setBusyRequestId(null);
    }
  }

  const isMentor = role === "INDUSTRY" || role === "ACADEMICIAN";
  const isCandidate = role === "CANDIDATE";

  if (loading) {
    return <p className="text-sm text-gray-400">Loading mentorship...</p>;
  }

  return (
    <div className="space-y-6">
      <header>
        <h3 className="text-lg font-bold text-white">Mentorship</h3>
        <p className="mt-1 text-sm text-gray-500">
          Mentors opt in. Requests and scheduled sessions are private to the
          candidate and mentor.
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

      {isMentor && (
        <form
          onSubmit={(event) => void saveProfile(event)}
          className="space-y-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
        >
          <div>
            <h4 className="font-semibold text-white">
              {profile ? "Your mentor profile" : "Opt in as a mentor"}
            </h4>
            <p className="mt-1 text-xs text-gray-500">
              Your profile is shown to signed-in users while you accept
              requests. Ratings and completed-session counts are not collected.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-gray-400">
              Headline
              <input
                required
                minLength={2}
                maxLength={191}
                value={profileForm.headline}
                onChange={(event) =>
                  setProfileForm({
                    ...profileForm,
                    headline: event.currentTarget.value,
                  })
                }
                placeholder="e.g. Senior engineer mentoring in cloud systems"
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              />
            </label>
            <label className="text-xs text-gray-400">
              Expertise (comma-separated)
              <input
                required
                value={profileForm.expertise}
                onChange={(event) =>
                  setProfileForm({
                    ...profileForm,
                    expertise: event.currentTarget.value,
                  })
                }
                placeholder="System design, Python, career growth"
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              />
            </label>
          </div>
          <label className="block text-xs text-gray-400">
            Mentor bio
            <textarea
              required
              minLength={10}
              maxLength={3000}
              rows={4}
              value={profileForm.bio}
              onChange={(event) =>
                setProfileForm({ ...profileForm, bio: event.currentTarget.value })
              }
              className="mt-1.5 w-full resize-y rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
            />
          </label>
          <label className="flex items-start gap-2 text-sm text-gray-300">
            <input
              type="checkbox"
              checked={profileForm.acceptingRequests}
              onChange={(event) =>
                setProfileForm({
                  ...profileForm,
                  acceptingRequests: event.currentTarget.checked,
                })
              }
              className="mt-0.5 accent-teal-400"
            />
            Show my profile and accept new requests
          </label>
          <button
            type="submit"
            disabled={savingProfile}
            className="rounded-xl bg-[#2DD4BF] px-4 py-2.5 text-sm font-semibold text-gray-950 disabled:opacity-50"
          >
            {savingProfile ? "Saving..." : profile ? "Save profile" : "Publish mentor profile"}
          </button>
        </form>
      )}

      {isMentor && (
        <section className="space-y-3">
          <div>
            <h4 className="font-semibold text-white">Requests to you</h4>
            <p className="mt-1 text-xs text-gray-500">
              Accepting a request requires a future session time and meeting
              link.
            </p>
          </div>
          {requests.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 bg-[#161B27] p-5 text-sm text-gray-400">
              {profile
                ? "No mentorship requests yet."
                : "Publish a mentor profile to receive candidate requests."}
            </p>
          ) : (
            <div className="space-y-3">
              {requests.map((request) => {
                const canCancel =
                  request.status === "PENDING" ||
                  (request.status === "ACCEPTED" &&
                    request.scheduledAt !== null &&
                    new Date(request.scheduledAt).getTime() > Date.now());
                return (
                  <article
                    key={request.id}
                    className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h5 className="font-semibold text-white">
                          {request.candidate.name}
                        </h5>
                        <p className="mt-1 text-xs text-gray-500">
                          {[request.candidate.university, request.candidate.course]
                            .filter(Boolean)
                            .join(" · ") || "Candidate profile details unavailable"}
                        </p>
                      </div>
                      <RequestStatus status={request.status} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-200">
                        {request.topic}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-gray-400">
                        {request.message}
                      </p>
                    </div>
                    {request.status === "ACCEPTED" && request.scheduledAt && (
                      <SessionDetails request={request} />
                    )}
                    {request.status === "PENDING" && (
                      <div className="flex flex-wrap gap-2">
                        {schedulingRequestId === request.id ? (
                          <form
                            onSubmit={(event) => {
                              event.preventDefault();
                              void decideRequest(request, "accept");
                            }}
                            className="grid w-full gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 sm:grid-cols-2"
                          >
                            <label className="text-xs text-gray-400">
                              Session date and time
                              <input
                                required
                                type="datetime-local"
                                value={sessionForm.scheduledAt}
                                onChange={(event) =>
                                  setSessionForm({
                                    ...sessionForm,
                                    scheduledAt: event.currentTarget.value,
                                  })
                                }
                                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
                              />
                            </label>
                            <label className="text-xs text-gray-400">
                              Meeting link
                              <input
                                required
                                type="url"
                                value={sessionForm.meetingUrl}
                                onChange={(event) =>
                                  setSessionForm({
                                    ...sessionForm,
                                    meetingUrl: event.currentTarget.value,
                                  })
                                }
                                placeholder="https://..."
                                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
                              />
                            </label>
                            <div className="flex flex-wrap gap-2 sm:col-span-2">
                              <button
                                type="submit"
                                disabled={busyRequestId === request.id}
                                className="rounded-lg bg-emerald-400 px-3 py-2 text-xs font-semibold text-gray-950 disabled:opacity-50"
                              >
                                {busyRequestId === request.id
                                  ? "Saving..."
                                  : "Accept and schedule"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSchedulingRequestId(null);
                                  setSessionForm(emptySession);
                                }}
                                className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300"
                              >
                                Back
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setSchedulingRequestId(request.id)}
                              className="rounded-lg bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-200"
                            >
                              Accept and schedule
                            </button>
                            <button
                              type="button"
                              disabled={busyRequestId === request.id}
                              onClick={() => void decideRequest(request, "decline")}
                              className="rounded-lg border border-rose-300/20 px-3 py-2 text-xs font-semibold text-rose-200 disabled:opacity-50"
                            >
                              {busyRequestId === request.id ? "Saving..." : "Decline"}
                            </button>
                          </>
                        )}
                      </div>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        disabled={busyRequestId === request.id}
                        onClick={() => void cancelRequest(request)}
                        className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 disabled:opacity-50"
                      >
                        Cancel request/session
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section className="space-y-3">
        <div>
          <h4 className="font-semibold text-white">
            {isCandidate ? "Available mentors" : "Mentor directory"}
          </h4>
          <p className="mt-1 text-xs text-gray-500">
            Profiles are published and managed by Industry and Academician
            mentors.
          </p>
        </div>
        {mentors.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 bg-[#161B27] p-5 text-sm text-gray-400">
            No mentors are accepting requests yet.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {mentors.map((mentor) => {
              const activeRequest = requests.find(
                (request) =>
                  request.mentor.id === mentor.id &&
                  (request.status === "PENDING" || request.status === "ACCEPTED"),
              );
              const isBusy = busyRequestId === mentor.id;
              return (
                <article
                  key={mentor.id}
                  className="space-y-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h5 className="font-semibold text-white">{mentor.name}</h5>
                      <p className="mt-1 text-sm text-gray-300">{mentor.headline}</p>
                      <p className="mt-1 text-xs text-gray-500">
                        {[mentor.designation, mentor.organization]
                          .filter(Boolean)
                          .join(" · ") || "SkillBridge mentor"}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-200">
                      Accepting requests
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-400">
                    {mentor.bio}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {mentor.expertise.map((item) => (
                      <span
                        key={item}
                        className="rounded-full border border-white/[0.06] bg-white/[0.04] px-2.5 py-1 text-xs text-gray-300"
                      >
                        {item}
                      </span>
                    ))}
                  </div>

                  {activeRequest && (
                    <div className="space-y-2 border-t border-white/[0.05] pt-3">
                      <p className="text-xs text-gray-400">
                        Your request:{" "}
                        <span className="font-medium text-white">
                          {requestStatusLabels[activeRequest.status]}
                        </span>
                      </p>
                      {activeRequest.status === "ACCEPTED" &&
                        activeRequest.scheduledAt && (
                          <SessionDetails request={activeRequest} />
                        )}
                    </div>
                  )}

                  {isCandidate &&
                    !activeRequest &&
                    (requestingMentorId === mentor.id ? (
                      <form
                        onSubmit={(event) => void sendRequest(event, mentor)}
                        className="space-y-3 border-t border-white/[0.05] pt-3"
                      >
                        <label className="block text-xs text-gray-400">
                          What would you like help with?
                          <input
                            required
                            minLength={3}
                            maxLength={191}
                            value={requestForm.topic}
                            onChange={(event) =>
                              setRequestForm({
                                ...requestForm,
                                topic: event.currentTarget.value,
                              })
                            }
                            placeholder="e.g. Preparing for a system design interview"
                            className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
                          />
                        </label>
                        <label className="block text-xs text-gray-400">
                          Message
                          <textarea
                            required
                            minLength={10}
                            maxLength={2000}
                            rows={3}
                            value={requestForm.message}
                            onChange={(event) =>
                              setRequestForm({
                                ...requestForm,
                                message: event.currentTarget.value,
                              })
                            }
                            className="mt-1.5 w-full resize-y rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
                          />
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="submit"
                            disabled={isBusy}
                            className="rounded-lg bg-[#F472B6] px-3 py-2 text-xs font-semibold text-gray-950 disabled:opacity-50"
                          >
                            {isBusy ? "Sending..." : "Send request"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRequestingMentorId(null);
                              setRequestForm({ topic: "", message: "" });
                            }}
                            className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setRequestingMentorId(mentor.id)}
                        className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 text-sm font-semibold text-white hover:bg-[#F472B6] hover:text-gray-950"
                      >
                        Request a session
                      </button>
                    ))}

                  {role === "INSTITUTION" && (
                    <p className="border-t border-white/[0.05] pt-3 text-xs text-gray-500">
                      Mentorship requests are available to candidate accounts.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {isCandidate && (
        <section className="space-y-3">
          <div>
            <h4 className="font-semibold text-white">Your requests</h4>
            <p className="mt-1 text-xs text-gray-500">
              One pending request or scheduled session is allowed per mentor.
              Closed requests stay in your history.
            </p>
          </div>
          {requests.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 bg-[#161B27] p-5 text-sm text-gray-400">
              You have not requested a mentorship session yet.
            </p>
          ) : (
            <div className="space-y-3">
              {requests.map((request) => {
                const canCancel =
                  request.status === "PENDING" ||
                  (request.status === "ACCEPTED" &&
                    request.scheduledAt !== null &&
                    new Date(request.scheduledAt).getTime() > Date.now());
                return (
                  <article
                    key={request.id}
                    className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h5 className="font-semibold text-white">
                          {request.mentor.name}
                        </h5>
                        <p className="mt-1 text-sm text-gray-400">{request.topic}</p>
                        <p className="mt-1 text-xs text-gray-600">
                          Requested {formatDate(request.createdAt)}
                        </p>
                      </div>
                      <RequestStatus status={request.status} />
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-400">
                      {request.message}
                    </p>
                    {request.status === "ACCEPTED" && request.scheduledAt && (
                      <SessionDetails request={request} />
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        disabled={busyRequestId === request.id}
                        onClick={() => void cancelRequest(request)}
                        className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 disabled:opacity-50"
                      >
                        {busyRequestId === request.id
                          ? "Saving..."
                          : request.status === "PENDING"
                            ? "Withdraw request"
                            : "Cancel session"}
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function RequestStatus({ status }: { status: MentorRequest["status"] }) {
  return (
    <span
      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${requestStatusStyles[status]}`}
    >
      {requestStatusLabels[status]}
    </span>
  );
}

function SessionDetails({
  request,
}: {
  request: MentorRequest;
}) {
  if (!request.scheduledAt) return null;

  return (
    <div className="rounded-xl border border-emerald-400/10 bg-emerald-400/[0.04] p-3">
      <p className="text-xs text-gray-400">
        Scheduled for{" "}
        <span className="font-medium text-white">
          {formatDate(request.scheduledAt)}
        </span>
      </p>
      {request.meetingUrl && (
        <a
          href={request.meetingUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-block text-xs font-semibold text-cyan-200 hover:text-cyan-100"
        >
          Join meeting
        </a>
      )}
    </div>
  );
}
