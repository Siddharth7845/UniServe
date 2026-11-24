# UniServe

**Your concern. Our responsibility.**

A student grievance and complaint management portal for a college — front end only,
built so a real REST API can be dropped in behind it without touching a component.

---

## Running it

Node.js is required and is **not currently installed on this machine**. Install Node 22 LTS first:

```bash
winget install OpenJS.NodeJS.LTS
```

winget will ask you to accept its source agreement the first time. Then:

```bash
npm install
npm run dev
```

The app serves on <http://localhost:5173>. Sign in with any seeded address (for example
`aarav.sharma@gndec.ac.in`) and any password of six or more characters, or use one of the
demo-account buttons on the login screen.

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Type-check with `tsc -b`, then production build |
| `npm run typecheck` | Type-check only |
| `npm test` | Run the service, permission, analytics and export tests (79 tests; run with an empty `VITE_API_URL`) |
| `npm run sync:server` | Regenerate the server's copies of `src/lib/insights.ts` and `src/lib/similarity.ts` after editing them |
| `npm run test:watch` | Same suite in watch mode |
| `npm run preview` | Serve the production build locally |

### Demo accounts

| Account | Role | What it shows |
| --- | --- | --- |
| Aarav Sharma | Student | Five complaints across every lifecycle state |
| Neha Kapoor | Department Officer | One department's queue, no cross-department visibility |
| Dr. Rahul Mehta | Grievance Officer | Screening, assignment, escalation, every complaint |
| Ananya Rao | Administrator | Adds the audit log and settings (there is no user-management screen yet) |

A dev-only switcher in the header moves between them. It is marked as a demo control and is
compiled out of production builds.

### Demoing loading and error states

Latency is simulated on every service call, so skeletons are visible in normal use. To force
failures, append a `fail` parameter: `?fail=complaints`, `?fail=analytics`, `?fail=audit`, or
`?fail=all`.

---

## Stack

React 19 · TypeScript 5.7 · Vite 6 · Tailwind CSS v4 · Radix UI primitives (shadcn/ui pattern) ·
Lucide icons · React Router 7 · Sonner for toasts.

No charting library — the analytics charts are hand-authored SVG so they stay inside the design
system and carry proper screen-reader tables.

---

## Architecture

```
src/
  index.css              design tokens: palette, radii, elevation, motion, focus
  types/                 the domain model — one file, no barrel re-exports
  lib/
    constants.ts         status / priority / privacy / category / outcome metadata
    permissions.ts       who may see and do what
    dates.ts  utils.ts   formatting helpers
  data/                  seed records (users, departments, complaints, notifications, audit)
  services/              the API boundary — see below
  hooks/                 useAuth, useAsync, useMediaQuery, useDebounced
  components/
    ui/                  shadcn-style primitives, owned in-tree
    layout/              StudentShell (top nav) · StaffShell (sidebar) · nav chrome
    complaints/          badges, cards, table, status timeline, filter bar
    dashboard/  forms/  notifications/  charts/  common/  auth/
  pages/
    auth/  student/  staff/
```

### The service boundary

Components never import from `src/data/`. Every read and write goes through `src/services/`,
and every service call goes through one function:

```ts
// src/services/client.ts
export async function request<T>(produce: () => T, options?: RequestOptions): Promise<T>
```

Replacing that one function body with `fetch` is the whole job of connecting a real backend.
`request()` also simulates latency and injects failures, which is what makes the skeleton and
error states demonstrable.

### Where privacy is enforced

One function — `toView()` in `src/services/complaints.ts` — turns a stored `Complaint` into a
`ComplaintView` for a specific viewer. It is the only place that decides:

- whether the complainant's identity is included at all,
- whether internal notes are included, and whether restricted ones are,
- whether internal timeline events are included,
- how an anonymous complainant's own messages are labelled.

No page can leak an identity by forgetting a check, because no page ever sees the raw record.

---

## Decisions worth knowing about

**Anonymous means anonymous to everyone.** The brief said anonymous hides the student from
"normal investigation staff". This implementation goes further: no role, administrator included,
can surface an anonymous complainant's identity through the interface. It is the only version of
the promise that survives a student asking "but who *can* see it?"

**Priority is derived, never asked.** Students are not asked how urgent their complaint is.
Harassment and campus-safety categories route straight to the grievance cell as critical with a
12-hour first-response window; a recurring issue becomes high; everything else is medium. This
keeps the priority signal meaningful in the staff queue.

**"Unsubstantiated" is not "false".** The wording that explains this lives in a single constant
(`COPY.unsubstantiatedExplainer`) and is reused everywhere the outcome appears — the student's
complaint page, the help page, and the staff outcome dialog.

**A malicious/fabricated finding is not a dropdown choice.** Selecting it in the outcome dialog
reveals required fields: a written justification, an evidence reference, a named senior reviewer,
and an explicit acknowledgement that an unproven allegation is not a fabricated one.

**Deadlines, escalation and closing follow fixed rules.** They live in `src/lib/deadlines.ts`
and `server/src/lib/deadlines.js` (keep the two in step) and are shown on the Settings page:

- A new complaint gets its block's first-response window (24 hours; 12 for harassment, ragging and
  safety). The first thing staff do that the complainant can see moves the deadline to the
  resolution window (72–96 hours from arrival).
- Six hours before a deadline the handler gets a reminder. If a department misses a deadline, the
  complaint moves to the Grievance Officer automatically and everyone involved is told.
- A complaint is resolved only by recording an outcome, and closed only after that, so the
  complainant always learns what was decided. A resolved complaint with no reply closes by itself
  after 7 days.
- The complainant can reopen a resolved or closed complaint at most twice, within 14 days of the
  outcome. A reopened complaint goes to the Grievance Officer, not back to the person who resolved it.
- Important notifications (new work for an officer, questions to the complainant, outcomes,
  escalations, closures, reopenings, deadline reminders) are also emailed when email is set up.

**Reporting and day-to-day tools for officers.**

- *Analytics* adds typical first-response time, first-response and resolution on-time rates, an
  average rating and a six-month satisfaction trend, a per-department performance table, and
  "repeat problems": the same issue in the same block reported three or more times in 30 days.
- *Monthly report* (`/staff/reports/monthly`, Grievance Officer only) is a one-page printable summary
  for the principal or committee; print it or save it as PDF.
- *Export CSV* on the Complaints page saves every complaint matching the current filters. It is built
  from the same privacy-checked views as the screen, so withheld identities stay withheld, and
  formula-like cells are defused for Excel.
- *"This is my problem too"*: while someone writes a facility complaint (infrastructure, hostel, IT),
  open look-alikes in the same block are offered so they can add themselves instead of filing again.
  Only complaints filed normally are ever offered, never confidential, anonymous, staff-conduct,
  harassment or safety ones, and only the title, status and date are shown. Supporters are told
  when it is resolved; staff see "N affected".
- *Reply templates* in the response box, and *bulk actions* on the Complaints page (send an
  acknowledgement, mark several as duplicates of one reference, close resolved ones). Bulk actions
  run the normal per-complaint checks, so anything not allowed is skipped and reported.

The calculations for analytics and "me too" are written once in `src/lib/insights.ts` and
`src/lib/similarity.ts`; the server uses copies generated by `npm run sync:server`.

**Colour is never the only signal.** Every status, priority and privacy badge carries a text
label and screen-reader text spelling out what the state means; the dot is decoration.

**No dark mode.** The brief did not ask for one. Tokens are structured so it could be added by
redefining the `@theme` colour variables, but shipping a half-considered second theme would have
cost polish on the journey that matters.

---

## Institution branding

`public/gndec-crest.webp` is the college crest (the 70th-year edition, 900 × 900 px with a
transparent background, about 98 KB). It is shown as the large faint watermark on the home and
sign-in pages, beside the institution name in the footers, and on printed reports. The constant
`INSTITUTION_CREST` in `src/lib/constants.ts` points at it; to change the crest, replace the file (or
point the constant at a new one).

The crest is the institution's own mark being used on the institution's own portal. The images
carry `alt=""` because the institution name is always rendered as text beside them.

## Tests

`npm test` runs 45 tests over the two layers where a mistake would actually matter:
`src/lib/permissions.test.ts` and `src/services/complaints.test.ts`. They are deliberately
behavioural rather than unit-shaped — each one asserts a rule the product promises:

- an anonymous complainant's identity is withheld from **every** role, asserted by iterating
  `ROLES` rather than listing the ones expected to fail;
- a confidential identity reaches the oversight tier and nobody below it;
- internal notes are absent from a student view even though the stored record has them;
- restricted notes are invisible to a department officer;
- one student cannot read another's complaint (403, not an empty page);
- priority is derived, and harassment/safety get a 12-hour clock;
- the appeal path reopens a complaint, clears `resolvedAt` and resets the deadline;
- escalation climbs the ladder and stops at level 3;
- a malicious finding stores its reviewer and justification, and lands in the audit log flagged
  sensitive.

The suite was mutation-checked: inverting the anonymity rule in `canSeeIdentity` fails three
tests across both files, including one that proves the identity leaks through to a freshly
created complaint. A green run therefore means something.

## Accessibility

- Skip link on both shells; visible focus rings on every interactive element.
- Every form control has a label; hints and errors are wired via `aria-describedby`, errors carry
  `role="alert"`, and invalid controls get `aria-invalid`.
- Dialogs, dropdowns, selects, tabs and tooltips come from Radix, so focus trapping, escape
  handling and arrow-key navigation are correct.
- Tables have `<caption>` (screen-reader only) and `scope="col"` headers.
- Charts render a visually hidden data table of the same numbers.
- Loading regions announce themselves with `role="status"` and `aria-busy`.
- `prefers-reduced-motion` collapses all animation.

## Responsive behaviour

Verified layouts at 390, 430, 768, 1024, 1280 and 1440. Tables become card lists below `md`
rather than shrinking — the staff card leads with the deadline, the student card with the status.
Navigation is a top bar for students and a sidebar for staff, both collapsing into a slide-over
sheet on small screens.

---

## Not built

This is the front end only. There is no backend, no database, no file storage and no real
authentication — passwords are not checked against anything. The seed data lives in memory, so
changes made during a session (submitting, replying, assigning) persist until reload and then
reset.

---

## Portals and sign-in

The home page (`/`) has a navbar with **Home · Student · Staff · Unifound · Admin**.

| Tab | Goes to | Who |
| --- | --- | --- |
| Student | `/login/student` | Students — sign in with their URN (University Roll No.), or create an account |
| Staff | `/login/staff` | Teachers — sign in with college email or employee ID, or create an account (name, employee ID, department, designation, email, phone) |
| Unifound | opens `VITE_UNIFOUND_URL` in a new tab | The separate Unifound project. Copy `.env.example` to `.env` and set the address |
| Admin | `/login/admin` | Administration (`GNDECadmin`) |

Teachers file complaints in the same portal as students (`/student/...`). They pick a block and then
one of **Lab equipment, Technical support, Classroom support**, and they have no privacy step.

In the admin portal every complaint shows a **Student / Teacher** badge. **Print / PDF** on a
complaint opens a printable report (complainant details, description, actions recommended or taken,
administrator signature) — choose *Save as PDF* in the print dialog to download it. Administrators
can also attach PDFs to a reply; the complainant can open them from the complaint page.

---

## Departments and officers

Every complaint belongs to the **block (department)** the student or teacher chose: CSE, Applied
Science, EE / ECE, ME, CE, Workshop or Hostel. It is routed straight to that department's single
**Department Officer**, and only that officer can see it.

A superior **Grievance Officer** receives a record of every complaint from every department. They can
filter by department, see a progress table for all departments on their dashboard, and take over any
complaint a department officer **transfers** to them. After a transfer the department officer keeps
read-only access, and the complainant is told the complaint was escalated.

Admin sign-in usernames. In **demo mode only** (no `VITE_API_URL`) they all use the password
`123456`, and the list is shown on the Admin sign-in page. With the real backend the list is hidden,
the passwords are whatever you set as `SEED_OFFICER_PASSWORD` when seeding, and each officer must
choose their own password at their first sign-in.

| Username | Role |
| --- | --- |
| `GNDECadmin` | Grievance Officer (all departments) |
| `cse.officer` | CSE officer |
| `appliedscience.officer` | Applied Science officer |
| `eeece.officer` | EE / ECE officer |
| `me.officer` | ME officer |
| `ce.officer` | CE officer |
| `workshop.officer` | Workshop officer |
| `hostel.officer` | Hostel officer |

## Analytics

The Grievance Officer has an **Analytics** page (`/staff/analytics`, also linked from the sidebar and
the dashboard). It shows total, open, resolved and overdue counts, a few plain-language sentences
summarising them, the five most frequent complaint types, complaints by department, the last seven
days, where complaints stand, students versus teachers, and how many were transferred. Department
officers, teachers and students cannot open it.

---

## Backend, database and file storage

UniServe now has a real backend in [`server/`](server/README.md): Node.js + Express, **MongoDB Atlas**
for data, **Cloudinary** for private photo/PDF storage, JWT sign-in with hashed passwords.

The website has two modes:

- **Demo mode** (default, when `VITE_API_URL` is empty): everything runs in the browser on sample data,
  nothing is saved. This is what `npm test` exercises.
- **Live mode** (`VITE_API_URL` set): the same screens talk to the API, so accounts, complaints,
  notifications and uploaded files are real and persistent.

Sign-up asks for a college email and creates the account only after the person types the 6-digit
code sent there; **Forgot password?** resets a password the same way. In demo mode no email is
sent and the code is shown on screen. Any signed-in user can also change their password from the
account menu (**Change password**). Student and staff accounts must use an address on the college domain, set by `COLLEGE_EMAIL_DOMAIN` on the
server and `VITE_COLLEGE_EMAIL_DOMAIN` on the website (both default to `gndec.ac.in`).

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for putting it online (Atlas, Cloudinary, Render, Vercel) and for
running it all locally.
