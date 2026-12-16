# SkillBridge

SkillBridge is a React/Vite frontend with a Node.js/Express API and a MySQL
database. The backend makes account registration, approval, profiles,
opportunities, applications, candidate assessments, and candidate portfolio
records persistent. Collaboration events and candidate registrations are also
stored in MySQL, as are opt-in mentor profiles, mentorship requests, and
scheduled sessions. Company innovation challenges, candidate proposals, and
verified team invitations and Academician research interest requests are
stored in MySQL. Formal research agreements and some institution workflows
remain planned for later stages.
Academician course-to-skill mappings are also saved privately to MySQL.
Academician publication records are saved privately to MySQL; citation counts
are user-provided and are not independently verified.
Some non-candidate dashboard sections still contain prototype content and must
not be treated as live records until their stages are implemented.

## Local setup

Requirements: Node.js 24, pnpm, and a running local MySQL Server on
`127.0.0.1:3306`. Keep MySQL local-only; this setup does not require opening
the database port to other devices.

1. Install project dependencies with `pnpm install`.
2. Run `pnpm db:setup` from the project root. Enter the MySQL root password
   only at its hidden local terminal prompt. The command creates the
   `skillbridge` and `skillbridge_shadow` databases, creates separate
   application and migration users with limited permissions, and writes
   generated local credentials to the git-ignored `.env` file. It never saves
   the MySQL root password.
3. Run `pnpm db:migrate` to create the tables from `prisma/schema.prisma`.
4. Run `pnpm admin:create` and enter an administrator name, email, and
   password at the local prompts. The administrator password must be at least
   12 characters. It is hashed before being stored.
5. Start the API with `pnpm dev:api`.
6. Start the frontend with `pnpm dev` in another terminal. In this workspace,
   Vite may already be running on port 8443; do not start a second Vite process
   on the same port.

The API listens only on `127.0.0.1:3001`. Vite proxies `/api` requests to it.
`WEB_ORIGINS` is a comma-separated allowlist of exact browser origins; the
local configuration permits both `http://localhost:8443` and
`http://127.0.0.1:8443`.
The API and browser use an HTTP-only session cookie; the browser never receives
the database password or password hashes.

## First-stage features

- Candidates can sign up and sign in with email/password.
- Industry, academician, and institution sign-ups remain pending until an
  administrator approves them.
- An administrator can sign in through the Administrator card on the
  role-selection page and approve or reject pending accounts.
- Candidates can view live opportunities and submit applications.
- Approved industry accounts can publish opportunities and review/update
  their applicants' statuses.
- Industry accounts can search candidates who have explicitly enabled profile
  visibility. Search results omit email and Candidate ID; candidates can turn
  visibility off from their profile at any time.
- Candidate and company profiles are created at sign-up and have authenticated
  profile update API routes.

## Collaboration events

- Active Industry and Academician accounts can publish, edit, and cancel their
  own upcoming events. Event changes are restricted to the account that created
  each event.
- Candidates can register for and cancel their own registrations. Optional
  seat limits are enforced by the API, and registration counts are stored with
  the event.
- Meeting links are visible only to the event owner and registered candidates.
  Cancelling an event keeps its existing registrations recorded.
- Event registrations are not a booking confirmation or attendance record.

## Mentorship

- Active Industry and Academician accounts may opt in by creating a mentor
  profile and can stop accepting new requests at any time.
- Candidates can send a topic and message. A mentor may decline or accept by
  providing a future session time and HTTP(S) meeting link.
- Only one pending request or scheduled session is allowed per candidate and
  mentor. Either participant may cancel before the scheduled start; request
  history is retained.
- Requests and meeting links are visible only to the involved candidate and
  mentor. Ratings and completed-session counts are not presented as live data.

## Innovation challenges

- Active Industry accounts can publish, close, or cancel company-owned
  challenges. Candidates see only open challenges that have not passed their
  deadline.
- Candidates submit a proposal individually or create a team of 2–5 registered
  candidates. Team invitations are delivered in-app; every teammate must
  accept before the captain can submit the proposal.
- Challenge owners can review submitted proposals and mark them shortlisted,
  selected, or not selected. Candidates can see the decision on their entry.
- Challenge, proposal, and invitation records are stored in MySQL. Company
  access is restricted to that company's challenges and entries; candidates
  can access only their own entries and invitations.

## Industry candidate search

- Candidate search is off by default. Candidates can opt in or opt out from the
  profile editor in My Portfolio; changing this setting does not affect their
  existing opportunity applications.
- Approved Industry accounts can search opted-in profiles by name/keyword,
  skill, university, course, study year, and location. Results are paginated.
- Search results include only a candidate’s name, education, skills, bio, and
  location. Candidate ID and email are not returned; the current version has
  no contact requests or profile export.
- Existing candidate profiles remain private unless each candidate enables
  search visibility.

## Academician course mapping

- Academicians can create, edit, and delete their own courses and map each
  course to a list of skills. Course and skill records are stored in MySQL and
  are visible only to the academician who owns the course.
- The Academic Portfolio's Courses Taught view reuses these saved courses,
  skills, and optional per-term aggregate enrollment reports. It does not show
  sample course ratings; ratings are not collected.
- Aggregate enrollment counts can be imported from the header-only CSV template
  in `templates/`. Counts are stored per course and term with the report date
  and source name; no student names, emails, or IDs are imported.
- An industry partner skill-demand CSV can also be imported. The UI calculates
  demand-weighted skill coverage from case-insensitive exact skill matches and
  shows the source and reporting period. Coverage is hidden when the report is
  more than 12 months old.
- Imports are private to the academician account. Source labels and values are
  user-provided; SkillBridge does not independently verify them.

## Academician dashboard

- The dashboard summarizes the signed-in academician's saved course mappings,
  recognitions, and current learning-program enrollments, along with open
  FDP, faculty internship, consultancy, and research opportunities.
- Event and mentorship cards continue to use saved records. Summary counts are
  returned by an Academician-only endpoint and do not expose student identities
  or other users' academic records.
- Quick links open event management, mentorship, course mapping, recognitions,
  learning programs, and faculty opportunities.

## Academician placement reports

- Academicians can create, edit, and delete private aggregate placement reports
  by reporting year and department, including cohort size, placed count, and
  optional average and highest package in LPA.
- Placement rates are calculated from the entered counts. Reports contain no
  candidate names or identifiers and are user-provided, not independently
  verified; application acceptance is not treated as proof of employment.

## Academician labour market intelligence

- The Academician Labour Intel view uses saved course mappings and the latest
  private industry skill-demand snapshot. It does not use district, placement,
  or historical decline statistics that have not been imported.
- Demand Signals ranks the imported demand values and identifies saved course
  skills that have no exact match in the latest snapshot. Skill Gap Map compares
  each course's mapped skills against that snapshot.
- The current view is read-only. Curriculum recommendations and capacity
  planning are not presented as live data until their records and workflows
  are implemented.

## Institution portal

- Institution accounts can maintain private aggregate placement reports by
  reporting year and department, with cohort size, placed count, optional
  average package, and optional highest package. Candidate identities are not
  collected.
- Institution dashboards summarize the latest placement reports, open Industry
  opportunities, upcoming collaboration events, and mentorship status.
- Institutions can browse live Industry opportunities read-only and use
  live Events and Mentorship collaboration areas.
- Institutions can import institution-owned skill-demand CSV snapshots. These
  snapshots are private to the Institution and do not mix with private
  Academician data. The view is honest read-only labour demand, not a district
  forecast or independently verified market analysis.

## Academician publications

- Academicians can add, edit, and delete their own publication records, including
  title, journal or conference, year, status, and a user-reported citation count.
- Records are stored in MySQL and restricted to the academician who owns them.
- Citation counts are not independently verified. Publication sharing and
  external research-profile synchronization are not enabled in this stage.

## Academician research projects

- Academicians can add, edit, and delete their own research project records,
  including status, progress, dates, optional team size, and optional funding
  details in INR.
- Project records are stored in MySQL and restricted to the academician who
  owns them. Project details and funding amounts are user-provided and are not
  independently verified.

## Academician recognitions

- Academicians can add, edit, and delete award, professional membership, and
  patent records in their private portfolio.
- Entries are stored in MySQL and restricted to the academician who owns them.
  Recognition information is user-provided and is not independently verified.

## Academician internships

- Academicians can browse open internship listings published by Industry
  accounts using the existing opportunities API.
- This view is read-only for Academicians; submitting applications is currently
  restricted to Candidate accounts.

## Academician FDP and research opportunities

- Active Industry accounts can publish FDP, faculty internship, consultancy,
  and research listings with optional deadlines and reported seat counts.
- Academicians can browse open listings without applying. Expired deadlines are
  hidden from their view; seat counts are informational and do not decrement.
- Candidate opportunity lists exclude these faculty-focused listing types.
  Listing details and seat counts are publisher-provided and not independently
  verified.

## Academician research partnerships

- Academicians can browse open Industry Research listings and send one saved
  interest request per listing. Academicians can withdraw a pending request;
  withdrawn or declined requests cannot be resubmitted in this version.
- Industry accounts publish Research listings through the existing
  Opportunities workflow and review incoming requests in the Research
  Interests tab.
- The Industry owner of a Research listing can accept or decline pending
  requests. The owner sees the Academician's name, department, and message,
  but not their email address.
- Requests are stored in MySQL and scoped to the listing owner and Academician.
  An interest request is not a contract, funding commitment, or seat
  reservation.

## Learning programs

- Active Industry accounts can publish and close company-owned certification,
  course, mentorship, and workshop programs with descriptions, duration,
  required skills, and a seat limit.
- Academicians can browse open programs, reserve a seat, and cancel their own
  enrollment. The API enforces capacity atomically and prevents duplicate
  enrollment.
- Industry providers see only aggregate enrollment counts, not academician
  identities or contact details. Closing a program prevents new enrollments;
  existing seat reservations remain recorded.
- Enrollment reserves a seat only. Course delivery, attendance, completion,
  and certificates are not part of this feature.

## Candidate portfolio

- Candidates can create, edit, and delete their own projects, certifications,
  and professional links. These records are saved to MySQL and are restricted
  to the signed-in candidate.
- Project and certification dates and URLs are validated by the API. Portfolio
  entries are user-provided; certifications are not independently verified.
- Public sharing and employer access are not enabled in this stage.

## Candidate assessments

- Candidate self-assessments and knowledge checks are saved to MySQL. Quiz
  answers are scored on the server; answer keys are not included in the
  question catalog sent to the browser.
- Assessment history and progress views use the candidate's saved results,
  not sample scores.
- Optional Gemini learning guidance is generated only after the candidate
  reviews the data-use notice and explicitly requests it. Assessment answers,
  selected skills, course, and study year are sent from the API server;
  direct identifiers and institution name are excluded. Requests use
  `store: false`, and generated JSON is validated before it is saved.
- To enable Gemini, create an API key in
  [Google AI Studio](https://aistudio.google.com/apikey), add it to the
  git-ignored local `.env` as `GEMINI_API_KEY=your-key`, and restart
  `pnpm dev:api`. Never place the key in frontend code or share it in chat.
  The default model is `gemini-3.5-flash-lite`; `GEMINI_MODEL` can be set
  locally to another model available to your API key. Check Google's current
  [model list](https://ai.google.dev/gemini-api/docs/models) and
  [pricing/data-use terms](https://ai.google.dev/gemini-api/docs/pricing)
  before using a different model or tier. The Free tier may use prompts to
  improve Google products.
- After receiving an updated database schema, run `pnpm db:migrate` from the
  project root. Prisma will create/apply additive migrations and regenerate
  its client. Do not delete the database to apply a schema change.

## Useful commands

- `pnpm typecheck` checks the frontend and backend TypeScript.
- `pnpm build` builds the frontend.
- `pnpm db:migrate` applies local Prisma migrations.
- `pnpm admin:create` creates an administrator account.

`.env` contains local secrets and is ignored by Git. Never commit it, use the
root account for the running API, or paste its values into chat.
#   S I H _ 2 0 2 6 _ F R O N T E N D _ F I N A L  
 