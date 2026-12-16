import { useCallback, useEffect, useState } from "react";
import type { ApiRole } from "../api";
import { apiRequest } from "../api";

type CollaborationEvent = {
  id: string;
  title: string;
  category: string;
  description: string;
  startsAt: string;
  endsAt: string | null;
  location: string | null;
  meetingUrl: string | null;
  capacity: number | null;
  registeredCount: number;
  cancelledAt: string | null;
  hasMeetingLink: boolean;
  organizer: string;
  ownerName: string;
  isOwner: boolean;
  isRegistered: boolean;
  createdAt: string;
};

type EventForm = {
  title: string;
  category: string;
  description: string;
  startsAt: string;
  endsAt: string;
  location: string;
  meetingUrl: string;
  capacity: string;
};

const emptyForm: EventForm = {
  title: "",
  category: "Workshop",
  description: "",
  startsAt: "",
  endsAt: "",
  location: "",
  meetingUrl: "",
  capacity: "",
};

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function toLocalDateTime(value: string): string {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function toEventForm(event: CollaborationEvent): EventForm {
  return {
    title: event.title,
    category: event.category,
    description: event.description,
    startsAt: toLocalDateTime(event.startsAt),
    endsAt: event.endsAt ? toLocalDateTime(event.endsAt) : "",
    location: event.location ?? "",
    meetingUrl: event.meetingUrl ?? "",
    capacity: event.capacity === null ? "" : String(event.capacity),
  };
}

function toEventPayload(form: EventForm) {
  return {
    title: form.title.trim(),
    category: form.category,
    description: form.description.trim(),
    startsAt: new Date(form.startsAt).toISOString(),
    endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
    location: form.location.trim() || null,
    meetingUrl: form.meetingUrl.trim() || null,
    capacity: form.capacity ? Number(form.capacity) : null,
  };
}

function formatDate(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function CollaborationEvents({ role }: { role: ApiRole }) {
  const [events, setEvents] = useState<CollaborationEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [form, setForm] = useState<EventForm>(emptyForm);

  const loadEvents = useCallback(async () => {
    setError("");
    try {
      const { events: result } = await apiRequest<{
        events: CollaborationEvent[];
      }>("/events");
      setEvents(result);
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not load events."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  async function submitEvent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const path = editingEventId
        ? `/events/${encodeURIComponent(editingEventId)}`
        : "/events";
      await apiRequest(path, {
        method: editingEventId ? "PATCH" : "POST",
        body: JSON.stringify(toEventPayload(form)),
      });
      setNotice(editingEventId ? "Event details saved." : "Event created.");
      setForm(emptyForm);
      setShowForm(false);
      setEditingEventId(null);
      await loadEvents();
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not save this event."));
    } finally {
      setSaving(false);
    }
  }

  async function registerForEvent(event: CollaborationEvent) {
    setBusyEventId(event.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/events/${encodeURIComponent(event.id)}/registrations`, {
        method: "POST",
      });
      setNotice("You are registered for this event.");
      await loadEvents();
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not register for this event."));
    } finally {
      setBusyEventId(null);
    }
  }

  async function cancelRegistration(event: CollaborationEvent) {
    setBusyEventId(event.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/events/${encodeURIComponent(event.id)}/registrations/me`,
        { method: "DELETE" },
      );
      setNotice("Your event registration was cancelled.");
      await loadEvents();
    } catch (requestError) {
      setError(
        errorMessage(requestError, "Could not cancel your event registration."),
      );
    } finally {
      setBusyEventId(null);
    }
  }

  async function cancelEvent(event: CollaborationEvent) {
    if (
      !window.confirm(
        `Cancel “${event.title}”? Candidates will no longer be able to register.`,
      )
    ) {
      return;
    }
    setBusyEventId(event.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/events/${encodeURIComponent(event.id)}/cancel`, {
        method: "POST",
      });
      setNotice("Event cancelled. Existing registrations remain recorded.");
      await loadEvents();
    } catch (requestError) {
      setError(errorMessage(requestError, "Could not cancel this event."));
    } finally {
      setBusyEventId(null);
    }
  }

  function startEditing(event: CollaborationEvent) {
    setEditingEventId(event.id);
    setForm(toEventForm(event));
    setShowForm(true);
    setError("");
    setNotice("");
  }

  function closeForm() {
    setShowForm(false);
    setEditingEventId(null);
    setForm(emptyForm);
  }

  const canCreateEvents = role === "INDUSTRY" || role === "ACADEMICIAN";
  const isCandidate = role === "CANDIDATE";

  if (loading) {
    return <p className="text-sm text-gray-400">Loading events...</p>;
  }

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-white">Events</h3>
          <p className="mt-1 text-sm text-gray-500">
            Events and registrations are saved to SkillBridge.
          </p>
        </div>
        {canCreateEvents && !showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="rounded-xl bg-[#F472B6] px-4 py-2.5 text-sm font-semibold text-gray-950 hover:bg-pink-300"
          >
            Create event
          </button>
        )}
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

      {showForm && canCreateEvents && (
        <form
          onSubmit={(event) => void submitEvent(event)}
          className="space-y-4 rounded-2xl border border-pink-400/15 bg-[#161B27] p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <h4 className="font-semibold text-white">
              {editingEventId ? "Edit event" : "Create an event"}
            </h4>
            <button
              type="button"
              onClick={closeForm}
              className="text-sm text-gray-400 hover:text-white"
            >
              Close
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-gray-400">
              Event title
              <input
                required
                minLength={3}
                maxLength={191}
                value={form.title}
                onChange={(event) =>
                  setForm({ ...form, title: event.currentTarget.value })
                }
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              />
            </label>
            <label className="text-xs text-gray-400">
              Category
              <select
                value={form.category}
                onChange={(event) =>
                  setForm({ ...form, category: event.currentTarget.value })
                }
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-[#111620] px-3 py-2.5 text-sm text-white"
              >
                {["Guest Lecture", "Hackathon", "Workshop", "Career Fair", "Other"].map(
                  (category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ),
                )}
              </select>
            </label>
            <label className="text-xs text-gray-400">
              Starts
              <input
                required
                type="datetime-local"
                value={form.startsAt}
                onChange={(event) =>
                  setForm({ ...form, startsAt: event.currentTarget.value })
                }
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              />
            </label>
            <label className="text-xs text-gray-400">
              Ends (optional)
              <input
                type="datetime-local"
                value={form.endsAt}
                onChange={(event) =>
                  setForm({ ...form, endsAt: event.currentTarget.value })
                }
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              />
            </label>
            <label className="text-xs text-gray-400">
              Location (optional)
              <input
                maxLength={191}
                value={form.location}
                onChange={(event) =>
                  setForm({ ...form, location: event.currentTarget.value })
                }
                placeholder="Venue or campus"
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              />
            </label>
            <label className="text-xs text-gray-400">
              Meeting link (optional)
              <input
                type="url"
                maxLength={2048}
                value={form.meetingUrl}
                onChange={(event) =>
                  setForm({ ...form, meetingUrl: event.currentTarget.value })
                }
                placeholder="https://..."
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
              />
            </label>
          </div>

          <label className="block text-xs text-gray-400">
            Description
            <textarea
              required
              minLength={10}
              maxLength={5000}
              rows={4}
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.currentTarget.value })
              }
              className="mt-1.5 w-full resize-y rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
            />
          </label>

          <label className="block max-w-xs text-xs text-gray-400">
            Maximum registrations (optional)
            <input
              type="number"
              min={1}
              max={100000}
              step={1}
              value={form.capacity}
              onChange={(event) =>
                setForm({ ...form, capacity: event.currentTarget.value })
              }
              placeholder="Leave blank for unlimited"
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-sm text-white"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#F472B6] px-4 py-2.5 text-sm font-semibold text-gray-950 disabled:opacity-50"
            >
              {saving ? "Saving..." : editingEventId ? "Save changes" : "Publish event"}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-gray-300 hover:bg-white/[0.04]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {events.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/10 bg-[#161B27] p-6 text-sm text-gray-400">
          {canCreateEvents
            ? "No events have been created yet. Publish an event to make it available to candidates."
            : "No upcoming events are available yet. Check back later."}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {events.map((event) => {
            const startsAt = new Date(event.startsAt);
            const isUpcoming = startsAt.getTime() > Date.now();
            const isFull =
              event.capacity !== null &&
              event.registeredCount >= event.capacity;
            const isBusy = busyEventId === event.id;
            const canManage = event.isOwner && isUpcoming && !event.cancelledAt;
            const canCancelRegistration =
              event.isRegistered &&
              (isUpcoming || Boolean(event.cancelledAt));

            return (
              <article
                key={event.id}
                className="flex flex-col gap-4 rounded-2xl border border-white/[0.06] bg-[#161B27] p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-pink-300">
                      {event.category}
                    </p>
                    <h4 className="mt-1 text-base font-bold text-white">
                      {event.title}
                    </h4>
                    <p className="mt-1 text-xs text-gray-500">
                      Hosted by {event.organizer}
                      {event.isOwner ? " · Your event" : ""}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      event.cancelledAt
                        ? "bg-rose-400/10 text-rose-200"
                        : isUpcoming
                          ? "bg-emerald-400/10 text-emerald-200"
                          : "bg-gray-400/10 text-gray-300"
                    }`}
                  >
                    {event.cancelledAt
                      ? "Cancelled"
                      : isUpcoming
                        ? "Upcoming"
                        : "Past"}
                  </span>
                </div>

                <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-400">
                  {event.description}
                </p>

                <div className="space-y-1.5 text-xs text-gray-400">
                  <p>
                    <span className="text-gray-600">Starts: </span>
                    {formatDate(event.startsAt)}
                  </p>
                  {event.endsAt && (
                    <p>
                      <span className="text-gray-600">Ends: </span>
                      {formatDate(event.endsAt)}
                    </p>
                  )}
                  {event.location && (
                    <p>
                      <span className="text-gray-600">Location: </span>
                      {event.location}
                    </p>
                  )}
                  {event.meetingUrl && (
                    <a
                      href={event.meetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-cyan-200 hover:text-cyan-100"
                    >
                      Open meeting link
                    </a>
                  )}
                  {!event.meetingUrl && event.hasMeetingLink && (
                    <p className="text-gray-500">
                      Meeting link is available to registered candidates.
                    </p>
                  )}
                </div>

                <div className="mt-auto border-t border-white/[0.05] pt-3">
                  <p className="text-xs text-gray-400">
                    {event.capacity === null
                      ? `${event.registeredCount} registered · No seat limit`
                      : `${event.registeredCount} / ${event.capacity} registered`}
                  </p>
                  {event.capacity !== null && (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-pink-400"
                        style={{
                          width: `${Math.min(
                            100,
                            (event.registeredCount / event.capacity) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2">
                    {isCandidate && canCancelRegistration && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void cancelRegistration(event)}
                        className="rounded-lg border border-amber-300/20 px-3 py-2 text-xs font-semibold text-amber-200 disabled:opacity-50"
                      >
                        {isBusy ? "Saving..." : "Cancel registration"}
                      </button>
                    )}
                    {isCandidate &&
                      !event.isRegistered &&
                      isUpcoming &&
                      !event.cancelledAt && (
                        <button
                          type="button"
                          disabled={isBusy || isFull}
                          onClick={() => void registerForEvent(event)}
                          className="rounded-lg bg-pink-400 px-3 py-2 text-xs font-semibold text-gray-950 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {isBusy
                            ? "Saving..."
                            : isFull
                              ? "Full"
                              : "Register"}
                        </button>
                      )}
                    {isCandidate && event.isRegistered && (
                      <span className="rounded-lg bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-200">
                        Registered
                      </span>
                    )}
                    {isCandidate &&
                      !event.isRegistered &&
                      !event.cancelledAt &&
                      isUpcoming &&
                      isFull && (
                        <span className="self-center text-xs text-amber-200">
                          Registration full
                        </span>
                      )}
                    {!isCandidate && !canCreateEvents && (
                      <span className="text-xs text-gray-500">
                        Candidate registration
                      </span>
                    )}
                    {canManage && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEditing(event)}
                          className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-gray-300 hover:bg-white/[0.04]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void cancelEvent(event)}
                          className="rounded-lg border border-rose-300/20 px-3 py-2 text-xs font-semibold text-rose-200"
                        >
                          {isBusy ? "Saving..." : "Cancel event"}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
