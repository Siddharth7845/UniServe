# UniServe API

Node.js + Express + MongoDB (Mongoose). JWT sign-in, private file storage on Cloudinary.

```
npm install
cp .env.example .env     # fill it in
npm run seed             # creates the officer accounts
npm run dev              # http://localhost:4000
npm test                 # privacy and permission rules (no database needed)
```

## What is enforced here

The website hides buttons, but **this server is what actually enforces the rules**:

- A department officer can read and change only their own department's complaints (`403` otherwise).
- Once a department officer transfers a complaint, they can read it but no longer act on it.
- An anonymous complainant's identity (name, id, URN, even the stored author id and audit entries) is never sent to anyone, including the Grievance Officer. See `src/lib/view.js` and its tests.
- Internal notes never reach complainants; restricted notes reach only the Grievance Officer.
- Files are validated by their contents (not their name), limited to photos and PDFs up to 10 MB, stored privately, and linked only through signed URLs inside views the viewer is allowed to see.
- Passwords are hashed with bcrypt; sign-in is rate-limited; every request re-checks the user in the database.
- Sign-up proves the person owns the college email: the account is created only after they enter a 6-digit code sent there. Codes are stored hashed, expire after 10 minutes, die after 5 wrong tries, work once, and can be re-sent once a minute. "Forgot password" answers the same way whether or not an account exists.
- Deadlines, reminders, automatic escalation to the Grievance Officer and auto-closing run on a
  schedule inside the API (`src/services/scheduler.js`, every 10 minutes while the API is awake).
  Rules are in `src/lib/deadlines.js`. A complaint can be resolved only by recording an outcome and
  closed only after that; it can be reopened at most twice, within 14 days of the outcome.
- `src/lib/insights.js` and `src/lib/similarity.js` are generated from the website's `src/lib/` by
  `npm run sync:server` (run in the website folder). Edit the TypeScript originals, not these.
- Important notifications are also emailed (when SMTP is configured), after the request completes,
  so a slow mail server never delays or undoes a change.
- Officer accounts created by `npm run seed` must choose their own password at first sign-in; until then the API refuses everything except changing it.

## Endpoints (all under `/api`, JSON, `Authorization: Bearer <token>` after sign-in)

| Method | Path | Who |
| --- | --- | --- |
| POST | `/auth/login/student` `/auth/login/teacher` `/auth/login/staff` | anyone |
| POST | `/auth/register/student` `/auth/register/teacher` — first call (no `code`) emails a 6-digit code and returns `202`; second call with `code` creates the account | anyone |
| POST | `/auth/password/forgot` (`email`) · `/auth/password/reset` (`email`, `code`, `newPassword`) | anyone |
| POST | `/auth/password` (`currentPassword`, `newPassword`) | signed in |
| GET | `/auth/me` | signed in |
| POST | `/uploads` (multipart, field `file`) | signed in |
| GET / POST | `/complaints` | list / create |
| GET | `/complaints/:ref` | permitted viewer |
| POST | `/complaints/:ref/{messages,notes,assign,status,priority,outcome,close,confirm,review,answer,actions,questions,transfer}` | by role |
| GET | `/complaints/similar?block=&typeLabel=&title=` — possible duplicates for someone writing a complaint (no identities) | students, teachers |
| POST | `/complaints/:ref/support` — "this is my problem too" | students, teachers |
| GET | `/stats/{student,staff,departments,analytics}` — `analytics` also takes `?month=YYYY-MM` for the monthly report | by role |
| GET, POST | `/notifications`, `/notifications/unread-count`, `/notifications/:id/read`, `/notifications/read-all` | signed in |
| GET | `/audit` | Grievance Officer |
| GET | `/health` | anyone |
